import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { listApplications, type VerificationStatus } from "@/server/verification-admin";

const STATUSES = new Set<VerificationStatus>(["pending", "approved", "rejected"]);

// Staff-only review queue. `requireAdminSession` is the real authorization
// boundary — re-checked here independently of the page-level gate and
// proxy.ts's route-level gate (see docs in admin-auth.ts).
export async function GET(request: Request) {
  const staff = await requireAdminSession(request);
  if (!staff.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: staff.status });
  }

  const statusParam = new URL(request.url).searchParams.get("status");
  const status: VerificationStatus =
    statusParam && STATUSES.has(statusParam as VerificationStatus)
      ? (statusParam as VerificationStatus)
      : "pending";

  const applications = await listApplications(status);
  return NextResponse.json({ applications });
}
