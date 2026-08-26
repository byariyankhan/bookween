import { NextResponse } from "next/server";
import {
  clientIpFromHeaders,
  requireAdminSession,
  stepUpAdmin,
} from "@/server/admin-auth";
import { db } from "@/server/db/client";

// Team & Access: remove a dashboard admin. Step-up gated like creation (a
// stolen session cookie must not be able to lock the founder out by
// deleting accounts). Two hard rules, both server-side:
//   * You cannot remove yourself — sign-out exists, and self-removal is how
//     the last-admin rule below would get raced.
//   * Removal takes the account's sessions, recovery codes, and any pending
//     enrollment rows with it in one transaction — nothing keeps working
//     after the row is gone.
// Since self-removal is refused, the last remaining admin can never be
// deleted through this route at all, so the dashboard cannot be orphaned
// (re-opening the one-time setup would otherwise be a VPS operation).
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  let body: { password?: unknown; code?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const password = typeof body.password === "string" ? body.password : "";
  const code = typeof body.code === "string" ? body.code : "";

  const stepUp = await stepUpAdmin(admin.adminId, password, code, clientIpFromHeaders(request.headers));
  if (!stepUp.ok) {
    return NextResponse.json(
      { error: stepUp.error },
      {
        status: stepUp.status,
        headers: stepUp.retryAfterSeconds
          ? { "Retry-After": String(stepUp.retryAfterSeconds) }
          : undefined,
      },
    );
  }

  const { id } = await params;
  if (id === admin.adminId) {
    return NextResponse.json(
      { error: "You can't remove your own admin account." },
      { status: 400 },
    );
  }

  const removed = await db.transaction().execute(async (trx) => {
    const target = await trx
      .selectFrom("adminUser")
      .select(["id", "email"])
      .where("id", "=", id)
      .executeTakeFirst();
    if (!target) return null;

    await trx.deleteFrom("adminSession").where("adminUserId", "=", id).execute();
    await trx.deleteFrom("adminRecoveryCode").where("adminUserId", "=", id).execute();
    await trx.deleteFrom("adminSetup").where("adminUserId", "=", id).execute();
    await trx.deleteFrom("adminUser").where("id", "=", id).execute();
    return target;
  });

  if (!removed) {
    return NextResponse.json({ error: "Admin not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, email: removed.email });
}
