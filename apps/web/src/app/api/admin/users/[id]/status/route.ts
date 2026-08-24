import { NextResponse } from "next/server";
import { requireStaffSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";

const MAX_REASON_LENGTH = 1000;

// Suspend or reinstate one account. Suspension is enforced in three
// places: this route deletes every existing session (immediate effect,
// everywhere), auth.ts's session.create.before hook refuses new sign-ins,
// and proxy.ts blocks page routes for any session that somehow survives.
// A reason is required and stored — a suspension nobody can explain later
// is a support problem waiting to happen.
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/users/[id]/status">,
) {
  const staff = await requireStaffSession(request);
  if (!staff.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: staff.status });
  }

  const { id } = await params;

  const body = (await request.json()) as { action?: unknown; reason?: unknown };
  if (body.action !== "suspend" && body.action !== "reinstate") {
    return NextResponse.json(
      { error: "action must be 'suspend' or 'reinstate'." },
      { status: 400 },
    );
  }

  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (body.action === "suspend" && reason.length === 0) {
    return NextResponse.json({ error: "A reason is required to suspend an account." }, { status: 400 });
  }
  if (reason.length > MAX_REASON_LENGTH) {
    return NextResponse.json(
      { error: `Reason must be ${MAX_REASON_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }

  // Locking yourself out of the admin panel, or two staff suspending each
  // other, is a foot-gun with no legitimate use — staff changes go
  // through the database deliberately.
  if (id === staff.userId) {
    return NextResponse.json({ error: "You can't suspend your own account." }, { status: 400 });
  }

  const target = await db
    .selectFrom("user")
    .select(["id", "role", "status"])
    .where("id", "=", id)
    .executeTakeFirst();
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  if (target.role === "staff") {
    return NextResponse.json({ error: "Staff accounts can't be suspended here." }, { status: 400 });
  }

  const newStatus = body.action === "suspend" ? "suspended" : "active";

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("user")
      .set({
        status: newStatus,
        statusReason: newStatus === "suspended" ? reason : null,
        statusChangedAt: new Date(),
        statusChangedBy: staff.userId,
      })
      .where("id", "=", id)
      .execute();

    // Signing them out everywhere is what makes a suspension immediate
    // rather than "effective whenever their session happens to expire".
    if (newStatus === "suspended") {
      await trx.deleteFrom("session").where("userId", "=", id).execute();
    }
  });

  return NextResponse.json({ status: newStatus });
}
