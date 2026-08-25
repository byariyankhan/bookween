import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { getApplicationDetail } from "@/server/verification-admin";

export async function GET(request: Request, { params }: RouteContext<"/api/admin/verification/applications/[id]">) {
  const staff = await requireAdminSession(request);
  if (!staff.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: staff.status });
  }

  const { id } = await params;
  const detail = await getApplicationDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
}
