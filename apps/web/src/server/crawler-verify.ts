import { promises as dnsPromises } from "node:dns";
import net from "node:net";

// A dedicated resolver on public DNS instead of the system one — some
// ISP/router resolvers (observed on the local dev machine) return
// ENOTFOUND for every PTR query, which would silently fail-closed all
// rDNS verification even for real crawlers.
const resolver = new dnsPromises.Resolver();
resolver.setServers(["8.8.8.8", "1.1.1.1"]);

// Verified search/answer-engine crawlers get the FULL content of
// members-only articles (so they rank/cite on the whole text, per
// Google's paywalled-content policy — the page carries the matching
// `isAccessibleForFree: false` structured data, which is what makes this
// sanctioned rather than cloaking). Verification is by IP, never by
// user-agent alone — a spoofed UA string ("curl -A Googlebot") would
// otherwise be a one-line paywall bypass. Anything unverifiable gets the
// teaser, same as any reader (fail-closed).
//
// Roster (deliberate, flagged in AI_HANDOFF): search/answer engines only.
// Pure TRAINING crawlers (GPTBot, ClaudeBot, CCBot) are excluded — full
// members content would end up inside model weights, not search results —
// and on-demand user fetchers (ChatGPT-User, Perplexity-User) are
// excluded because "ask the AI to read it for you" would be a reader-
// facing paywall bypass, not indexing.

type CrawlerName = "googlebot" | "bingbot" | "applebot" | "oai-searchbot" | "perplexitybot";

const UA_PATTERNS: Array<[CrawlerName, RegExp]> = [
  ["googlebot", /googlebot/i],
  ["bingbot", /bingbot/i],
  ["applebot", /applebot/i],
  ["oai-searchbot", /oai-searchbot/i],
  ["perplexitybot", /perplexitybot/i],
];

// Reverse-DNS verification (the method these engines themselves document):
// PTR of the caller's IP must end in one of these, and the hostname must
// resolve forward to the same IP.
const RDNS_SUFFIXES: Partial<Record<CrawlerName, string[]>> = {
  googlebot: [".googlebot.com", ".google.com"],
  bingbot: [".search.msn.com"],
  applebot: [".applebot.apple.com"],
};

// Published IP-range lists (Google's prefixes JSON format) for engines
// without a reverse-DNS story.
const IP_LIST_URLS: Partial<Record<CrawlerName, string>> = {
  "oai-searchbot": "https://openai.com/searchbot.json",
  perplexitybot: "https://www.perplexity.ai/perplexitybot.json",
};

const VERIFY_TIMEOUT_MS = 2500;
const RESULT_TTL_MS = 24 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 10 * 60 * 1000;
const RESULT_CACHE_MAX = 2000;

// ip → verdict, so repeat hits from the same crawler IP skip the DNS/HTTP
// round trip. Plain Map with size cap — crawler IP pools are small.
const resultCache = new Map<string, { ok: boolean; expires: number }>();
const ipListCache = new Map<string, { blockList: net.BlockList | null; expires: number }>();

function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), VERIFY_TIMEOUT_MS)),
  ]);
}

async function verifyByRdns(ip: string, suffixes: string[]): Promise<boolean> {
  try {
    const hostnames = await resolver.reverse(ip);
    for (const hostname of hostnames) {
      const lower = hostname.toLowerCase();
      if (!suffixes.some((suffix) => lower.endsWith(suffix))) continue;
      // Forward-confirm: anyone can point their own PTR at a fake
      // "x.googlebot.com" name, but only Google can make that name
      // resolve back to the caller's IP.
      const records =
        net.isIP(ip) === 6 ? await resolver.resolve6(hostname) : await resolver.resolve4(hostname);
      if (records.includes(ip)) return true;
    }
  } catch {
    // NXDOMAIN / no PTR / resolver error — not verifiable.
  }
  return false;
}

async function loadIpList(url: string): Promise<net.BlockList | null> {
  const cached = ipListCache.get(url);
  if (cached && cached.expires > Date.now()) return cached.blockList;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS) });
    if (!response.ok) throw new Error(String(response.status));
    const body = (await response.json()) as {
      prefixes?: Array<{ ipv4Prefix?: string; ipv6Prefix?: string }>;
    };
    const blockList = new net.BlockList();
    for (const prefix of body.prefixes ?? []) {
      const cidr = prefix.ipv4Prefix ?? prefix.ipv6Prefix;
      if (!cidr) continue;
      const [addr, bits] = cidr.split("/");
      blockList.addSubnet(addr, Number(bits), prefix.ipv6Prefix ? "ipv6" : "ipv4");
    }
    ipListCache.set(url, { blockList, expires: Date.now() + RESULT_TTL_MS });
    return blockList;
  } catch {
    // Unreachable list — cache the failure briefly so a provider outage
    // doesn't add a DNS-timeout to every article render.
    ipListCache.set(url, { blockList: null, expires: Date.now() + FAILURE_TTL_MS });
    return null;
  }
}

async function verifyByIpList(ip: string, url: string): Promise<boolean> {
  const blockList = await loadIpList(url);
  if (!blockList) return false;
  const family = net.isIP(ip);
  if (family === 0) return false;
  return blockList.check(ip, family === 6 ? "ipv6" : "ipv4");
}

// The caller's real IP. `X-Real-IP` is set (overwritten, not appended) by
// this app's own Nginx from the socket address, so it can't be spoofed in
// production. The X-Forwarded-For fallback takes the LAST entry — the one
// our proxy appended — never the client-editable first one.
function clientIpFrom(requestHeaders: Headers): string | null {
  const realIp = requestHeaders.get("x-real-ip")?.trim();
  if (realIp && net.isIP(realIp)) return realIp;
  const forwarded = requestHeaders.get("x-forwarded-for");
  if (forwarded) {
    const last = forwarded.split(",").at(-1)?.trim();
    if (last && net.isIP(last)) return last;
  }
  return null;
}

export async function isVerifiedContentCrawler(requestHeaders: Headers): Promise<boolean> {
  const userAgent = requestHeaders.get("user-agent") ?? "";
  const match = UA_PATTERNS.find(([, pattern]) => pattern.test(userAgent));
  if (!match) return false;

  const ip = clientIpFrom(requestHeaders);
  if (!ip) return false;

  const cached = resultCache.get(ip);
  if (cached && cached.expires > Date.now()) return cached.ok;

  const [name] = match;
  const rdnsSuffixes = RDNS_SUFFIXES[name];
  const ipListUrl = IP_LIST_URLS[name];
  const ok = await withTimeout(
    rdnsSuffixes
      ? verifyByRdns(ip, rdnsSuffixes)
      : ipListUrl
        ? verifyByIpList(ip, ipListUrl)
        : Promise.resolve(false),
    false,
  );

  if (resultCache.size >= RESULT_CACHE_MAX) resultCache.clear();
  resultCache.set(ip, { ok, expires: Date.now() + (ok ? RESULT_TTL_MS : FAILURE_TTL_MS) });
  return ok;
}
