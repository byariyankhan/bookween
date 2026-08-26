import net from "node:net";

// The caller's real IP, as seen by Nginx.
//
// Nginx OVERWRITES X-Real-IP on every proxied request, so in production it is
// trustworthy. X-Forwarded-For is not: a client can send its own, and ours is
// APPENDED to whatever arrived — so the last entry is the one our proxy wrote
// and every earlier one is client-supplied fiction. Taking the first entry (the
// common mistake) would let anyone forge an identity and walk straight through
// any per-IP limit built on it.
//
// Returns null rather than a placeholder when neither header parses as an IP:
// callers decide what an unidentifiable client means for them, instead of every
// such request silently sharing one bucket named "unknown".
export function clientIpFromHeaders(headers: Headers): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && net.isIP(realIp)) return realIp;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const last = forwarded.split(",").at(-1)?.trim();
    if (last && net.isIP(last)) return last;
  }
  return null;
}
