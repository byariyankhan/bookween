import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { parseLanguageChoice, setLanguageChoice } from "@/server/visitor-language";

// A signed-out visitor telling us which languages to compose their feed in.
// Deliberately open to anonymous callers — that is the entire point: the
// visitor most likely to be handed the wrong language is the one who has
// never signed in, and asking them to create an account first would make
// the correction cost more than the problem.
//
// It stores a cookie in that browser and nothing else: no row, no profile,
// no record of who asked. A signed-in reader's languages are a real
// persisted field and are set through onboarding instead, so this endpoint
// never touches them.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session?.user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => ({}))) as { languages?: unknown };
  const languages = parseLanguageChoice(body.languages);
  if (!languages) {
    return NextResponse.json({ error: "Choose at least one language." }, { status: 400 });
  }

  await setLanguageChoice(languages);
  return NextResponse.json({ languages });
}
