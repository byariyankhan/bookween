import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import {
  getRelatedTags,
  getSuggestedWriters,
  searchArticles,
  searchTags,
  searchWriters,
} from "@/server/search";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  const query = new URL(request.url).searchParams.get("q") ?? "";

  const [articles, writers, tags, relatedTags, suggestedWriters] = await Promise.all([
    searchArticles(query),
    searchWriters(query, session?.user.id ?? null),
    searchTags(query),
    getRelatedTags(),
    getSuggestedWriters(session?.user.id ?? null),
  ]);

  return NextResponse.json({ articles, writers, tags, relatedTags, suggestedWriters });
}
