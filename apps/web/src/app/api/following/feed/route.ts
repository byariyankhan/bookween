import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getFollowedWritersPosts } from "@/server/post-preview";

// The caller's own Following feed — recent articles from the writers
// they follow (the /following page's content).
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  return NextResponse.json({ posts: await getFollowedWritersPosts(session.user.id) });
}
