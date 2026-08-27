import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import {
  getRelatedTags,
  getSuggestedWriters,
  searchArticles,
  searchTags,
  searchWriters,
} from "@/server/search";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });

  // Search runs five real queries, several of them ILIKE scans over every
  // post and user — the most expensive thing an anonymous visitor can ask
  // for. Counted per user when signed in, per IP otherwise.
  const limited = await enforceRateLimit(request, RATE_LIMITS.search, session?.user.id ?? null);
  if (limited) return limited;

  const query = new URL(request.url).searchParams.get("q") ?? "";

  const [articles, writers, tags, relatedTags, suggestedWriters] = await Promise.all([
    searchArticles(query, session?.user.id ?? null),
    searchWriters(query, session?.user.id ?? null),
    searchTags(query),
    getRelatedTags(),
    getSuggestedWriters(session?.user.id ?? null),
  ]);

  return NextResponse.json({ articles, writers, tags, relatedTags, suggestedWriters });
}
