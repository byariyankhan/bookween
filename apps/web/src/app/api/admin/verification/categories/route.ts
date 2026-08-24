import { NextResponse } from "next/server";
import { requireStaffSession } from "@/server/admin-auth";
import { listVerificationCategoriesForAdmin } from "@/server/verification-categories";

export async function GET(request: Request) {
  const staff = await requireStaffSession(request);
  if (!staff.ok) {
    return NextResponse.json({ error: "Not found" }, { status: staff.status });
  }

  return NextResponse.json({ categories: await listVerificationCategoriesForAdmin() });
}
