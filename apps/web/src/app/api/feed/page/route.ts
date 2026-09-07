import { NextResponse } from "next/server";
import { isUuidLike } from "@/lib/uuid";
import { auth } from "@/server/auth";
import { getHomeFeedPage, HOME_FEED_MAX_EXCLUDE } from "@/server/home-feed";
import { visitorLanguagesForRequest } from "@/server/visitor-language";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// The next page of the home feed — what "Load more" on / asks for. POST,
// not GET, because a signed-in reader's page is defined by the ids they
// have already seen and that list does not fit in a URL. Guests page by
// offset instead (their ranking is the same for everyone). The session is
// optional on purpose: a guest home has a "Load more" too.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session?.user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => ({}))) as {
    excludeIds?: unknown;
    offset?: unknown;
  };
  const excludeIds = Array.isArray(body.excludeIds)
    ? body.excludeIds.filter(isUuidLike).slice(0, HOME_FEED_MAX_EXCLUDE)
    : [];
  const offset =
    typeof body.offset === "number" && Number.isInteger(body.offset) && body.offset >= 0
      ? Math.min(body.offset, HOME_FEED_MAX_EXCLUDE)
      : 0;

  const page = await getHomeFeedPage({
    session,
    visitorLanguages: session ? null : await visitorLanguagesForRequest(),
    excludeIds,
    offset,
  });
  return NextResponse.json(page);
}
