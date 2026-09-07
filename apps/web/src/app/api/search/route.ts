import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { searchArticles, searchWriters } from "@/server/search";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// Two queries, and only once someone has actually asked for something.
//
// This used to run FIVE on every call, of which three — searchTags,
// getRelatedTags, getSuggestedWriters — were serialised into the response
// and rendered by nothing at all; the Tags tab and the sidebar that once
// used them are both gone. getRelatedTags was the worst of them: an unnest
// over the categoryTags AND keywords arrays of every published post, on a
// screen that never showed a tag.
//
// And it ran them all for a blank query too, because searchArticles treated
// "" as "no filter" — so merely OPENING the search screen ILIKE-scanned the
// whole post table and shipped every article back. That is a table dump on
// page load, growing linearly with the archive, reachable by anyone with no
// account. Nothing is searched until there is something to search for.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });

  // Still counted even when the answer costs nothing: the limit is what
  // stops someone discovering that an empty q is a free endpoint to hammer.
  const limited = await enforceRateLimit(request, RATE_LIMITS.search, session?.user.id ?? null);
  if (limited) return limited;

  const query = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (!query) return NextResponse.json({ articles: [], writers: [] });

  const [articles, writers] = await Promise.all([
    searchArticles(query, session?.user.id ?? null),
    searchWriters(query, session?.user.id ?? null),
  ]);

  return NextResponse.json({ articles, writers });
}
