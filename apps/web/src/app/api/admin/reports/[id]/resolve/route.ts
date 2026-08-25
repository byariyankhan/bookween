import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";

// Staff-only, independently re-checked here (layer 3 — proxy.ts's /admin
// gate and the page's own check never substitute for this one). The
// status transition is an atomic conditional UPDATE, same pattern as the
// verification decide endpoint: a second concurrent resolve matches zero
// rows and gets a clean 409 instead of double-processing.
export async function POST(request: Request, { params }: RouteContext<"/api/admin/reports/[id]/resolve">) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = (await request.json()) as { action?: unknown };
  if (body.action !== "resolved" && body.action !== "dismissed") {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const updated = await db
    .updateTable("report")
    .set({ status: body.action, resolverId: admin.adminId, resolvedAt: new Date() })
    .where("id", "=", id)
    .where("status", "=", "open")
    .returning("id")
    .executeTakeFirst();

  if (!updated) {
    return NextResponse.json({ error: "This report was already handled." }, { status: 409 });
  }

  return NextResponse.json({ status: body.action });
}
