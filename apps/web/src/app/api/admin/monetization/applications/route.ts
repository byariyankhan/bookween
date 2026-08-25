import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import {
  listMonetizationApplications,
  type MonetizationApplicationStatus,
} from "@/server/monetization";

const STATUSES: (MonetizationApplicationStatus | "all")[] = ["pending", "approved", "rejected", "all"];

export async function GET(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not found" }, { status: admin.status });
  }

  const statusParam = new URL(request.url).searchParams.get("status");
  const status = STATUSES.includes(statusParam as MonetizationApplicationStatus | "all")
    ? (statusParam as MonetizationApplicationStatus | "all")
    : "pending";

  return NextResponse.json({ applications: await listMonetizationApplications(status) });
}
