import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { listVerificationCategoriesForAdmin } from "@/server/verification-categories";

export async function GET(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not found" }, { status: admin.status });
  }

  return NextResponse.json({ categories: await listVerificationCategoriesForAdmin() });
}
