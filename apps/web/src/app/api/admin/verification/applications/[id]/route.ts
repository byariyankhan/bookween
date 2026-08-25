import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { getApplicationDetail } from "@/server/verification-admin";

export async function GET(request: Request, { params }: RouteContext<"/api/admin/verification/applications/[id]">) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const { id } = await params;
  const detail = await getApplicationDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
}
