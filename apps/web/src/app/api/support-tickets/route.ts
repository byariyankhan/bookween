import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

const MAX_MESSAGE_LENGTH = 2000;
// Narrow, endpoint-local abuse guard (no general rate-limiting exists —
// same known project-wide gap as the report/verification-upload caps).
const MAX_TICKETS_PER_HOUR = 5;

// Real backing for Request a Feature and Report a Problem — replaces the
// fake success screen and the mailto: link.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json()) as { type?: unknown; message?: unknown };
  if (body.type !== "feature" && body.type !== "problem") {
    return NextResponse.json({ error: "Invalid ticket type." }, { status: 400 });
  }
  if (
    typeof body.message !== "string" ||
    body.message.trim().length === 0 ||
    body.message.length > MAX_MESSAGE_LENGTH
  ) {
    return NextResponse.json(
      { error: `Add a few details (up to ${MAX_MESSAGE_LENGTH} characters).` },
      { status: 400 },
    );
  }

  const recent = await db
    .selectFrom("supportTicket")
    .select((eb) => eb.fn.countAll<string>().as("count"))
    .where("userId", "=", session.user.id)
    .where("createdAt", ">", new Date(Date.now() - 60 * 60 * 1000))
    .executeTakeFirstOrThrow();
  if (Number(recent.count) >= MAX_TICKETS_PER_HOUR) {
    return NextResponse.json({ error: "Too many submissions — try again later." }, { status: 429 });
  }

  await db
    .insertInto("supportTicket")
    .values({
      id: uuidv7(),
      userId: session.user.id,
      type: body.type,
      message: body.message.trim(),
      resolverId: null,
      resolvedAt: null,
    })
    .execute();

  return NextResponse.json({ ok: true });
}
