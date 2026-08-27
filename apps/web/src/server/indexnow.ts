import { PUBLIC_SITE_URL } from "@/lib/public-site";

// IndexNow: the one real "we published something" push that exists.
//
// One submission reaches Bing, Yandex, Seznam and Naver — they share the
// protocol and forward between themselves. Google is NOT among them and has
// no equivalent: its sitemap ping was retired in 2023, and its Indexing API
// is limited to JobPosting and BroadcastEvent, so for Google the answer
// remains an accurate sitemap plus Search Console. Nothing here pretends
// otherwise.
//
// The key is not a secret. The protocol requires it to be publicly
// fetchable at https://bookween.com/<key>.txt — that file IS the proof of
// control, so anyone can read it by design. It lives in the repo next to
// the code that sends it, and a test keeps the two from drifting apart.
export const INDEXNOW_KEY = "d0f4e00f1be2b3140fdee503fbe0b60f4af76076dc44ffae";

const ENDPOINT = "https://api.indexnow.org/indexnow";

export type IndexNowResult =
  | { submitted: true; status: number; urls: string[] }
  | { submitted: false; reason: string };

// Never throws and never rejects: publishing an article must not depend on
// a search engine being reachable. The caller runs this after the response
// is already on its way, and the worst case is a URL that gets crawled on
// the engine's own schedule instead of within minutes.
export async function submitToIndexNow(paths: string[]): Promise<IndexNowResult> {
  const host = new URL(PUBLIC_SITE_URL).host;

  // Localhost and preview hosts have nothing to submit — an engine cannot
  // fetch them, and sending them would only teach it that we send junk.
  if (host === "localhost" || host.startsWith("localhost:") || host.endsWith(".local")) {
    return { submitted: false, reason: `not a public host (${host})` };
  }

  const urlList = [...new Set(paths)].map((path) => `${PUBLIC_SITE_URL}${path}`);
  if (urlList.length === 0) return { submitted: false, reason: "no urls" };

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key: INDEXNOW_KEY,
        keyLocation: `${PUBLIC_SITE_URL}/${INDEXNOW_KEY}.txt`,
        urlList,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    // 200 accepted, 202 accepted-pending-key-validation. 403 means the key
    // file is not reachable, 422 that the URLs do not match the host — both
    // are our bugs, and both are worth seeing in the logs rather than
    // swallowing.
    if (response.status !== 200 && response.status !== 202) {
      console.error(`IndexNow refused ${response.status} for ${urlList.join(", ")}`);
    }
    return { submitted: true, status: response.status, urls: urlList };
  } catch (error) {
    console.error("IndexNow submission failed", error);
    return { submitted: false, reason: String(error) };
  }
}
