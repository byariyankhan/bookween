import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";

// Staff-only, independently re-checked (layer 3). Atomic conditional
// UPDATE, same double-processing protection as the report/verification
// decide endpoints.
export async function POST(request: Request, { params }: RouteContext<"/api/admin/tickets/[id]/close">) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const updated = await db
    .updateTable("supportTicket")
    .set({ status: "closed", resolverId: admin.adminId, resolvedAt: new Date() })
    .where("id", "=", id)
    .where("status", "=", "open")
    .returning("id")
    .executeTakeFirst();

  if (!updated) {
    return NextResponse.json({ error: "This ticket was already closed." }, { status: 409 });
  }

  return NextResponse.json({ status: "closed" });
}
