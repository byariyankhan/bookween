import { NextResponse } from "next/server";
import { requireStaffSession } from "@/server/admin-auth";
import {
  listMonetizationApplications,
  type MonetizationApplicationStatus,
} from "@/server/monetization";

const STATUSES: MonetizationApplicationStatus[] = ["pending", "approved", "rejected"];

export async function GET(request: Request) {
  const staff = await requireStaffSession(request);
  if (!staff.ok) {
    return NextResponse.json({ error: "Not found" }, { status: staff.status });
  }

  const statusParam = new URL(request.url).searchParams.get("status");
  const status = STATUSES.includes(statusParam as MonetizationApplicationStatus)
    ? (statusParam as MonetizationApplicationStatus)
    : "pending";

  return NextResponse.json({ applications: await listMonetizationApplications(status) });
}
