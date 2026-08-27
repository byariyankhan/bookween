import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import {
  isReportReason,
  isReportTargetType,
  MAX_REPORT_DETAILS_LENGTH,
  MAX_REPORTS_PER_HOUR,
} from "@/lib/report-reasons";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "23505");
}

// Real article/comment reporting. The server independently validates the
// reason, the target's existence, and the caller's rate — and the partial
// unique index (0033_reports.ts) makes duplicate open reports a real DB
// conflict, not just an app-level check.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json()) as {
    targetType?: unknown;
    targetId?: unknown;
    reason?: unknown;
    details?: unknown;
  };

  if (typeof body.targetType !== "string" || !isReportTargetType(body.targetType)) {
    return NextResponse.json({ error: "Invalid report target." }, { status: 400 });
  }
  if (typeof body.targetId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.targetId)) {
    return NextResponse.json({ error: "Invalid report target." }, { status: 400 });
  }
  if (typeof body.reason !== "string" || !isReportReason(body.reason)) {
    return NextResponse.json({ error: "Choose a valid reason." }, { status: 400 });
  }
  if (
    typeof body.details !== "string" ||
    body.details.trim().length === 0 ||
    body.details.length > MAX_REPORT_DETAILS_LENGTH
  ) {
    return NextResponse.json(
      { error: `Describe the issue (up to ${MAX_REPORT_DETAILS_LENGTH} characters).` },
      { status: 400 },
    );
  }

  // The target has to actually exist — a report against a guessed id is
  // rejected rather than filed as junk for staff to chase.
  if (body.targetType === "article") {
    const post = await db
      .selectFrom("post")
      .select("id")
      .where("id", "=", body.targetId)
      .where("publishedAt", "is not", null)
      .executeTakeFirst();
    if (!post) return NextResponse.json({ error: "Article not found." }, { status: 404 });
  } else if (body.targetType === "conversation") {
    // Anchored to the caller's own participant row, not just the
    // conversation's existence: without that, anyone could file a report
    // against a thread they are not in — junk for staff, and a way to
    // learn that a given conversation id is real.
    const participant = await db
      .selectFrom("conversationParticipant")
      .select("conversationId")
      .where("conversationId", "=", body.targetId)
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    if (!participant) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
  } else {
    const comment = await db
      .selectFrom("comment")
      .select("id")
      .where("id", "=", body.targetId)
      .executeTakeFirst();
    if (!comment) return NextResponse.json({ error: "Comment not found." }, { status: 404 });
  }

  const recent = await db
    .selectFrom("report")
    .select((eb) => eb.fn.countAll<string>().as("count"))
    .where("reporterId", "=", session.user.id)
    .where("createdAt", ">", new Date(Date.now() - 60 * 60 * 1000))
    .executeTakeFirstOrThrow();
  if (Number(recent.count) >= MAX_REPORTS_PER_HOUR) {
    return NextResponse.json({ error: "Too many reports — try again later." }, { status: 429 });
  }

  try {
    await db
      .insertInto("report")
      .values({
        id: uuidv7(),
        reporterId: session.user.id,
        targetType: body.targetType,
        targetId: body.targetId,
        reason: body.reason,
        details: body.details.trim(),
        resolverId: null,
        resolvedAt: null,
      })
      .execute();
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "You've already reported this — our team will review it." },
        { status: 409 },
      );
    }
    throw error;
  }

  return NextResponse.json({ ok: true });
}
