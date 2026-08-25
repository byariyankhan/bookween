import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { listApplications, type VerificationQueueFilter } from "@/server/verification-admin";

const FILTERS = new Set<VerificationQueueFilter>(["all", "pending", "approved", "rejected"]);

// Staff-only review queue. `requireAdminSession` is the real authorization
// boundary — re-checked here independently of the page-level gate and
// proxy.ts's route-level gate (see docs in admin-auth.ts).
export async function GET(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const url = new URL(request.url);
  const statusParam = url.searchParams.get("status");
  const filter: VerificationQueueFilter =
    statusParam && FILTERS.has(statusParam as VerificationQueueFilter)
      ? (statusParam as VerificationQueueFilter)
      : "pending";
  const page = Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1;

  const { applications, total } = await listApplications(filter, page);
  return NextResponse.json({ applications, total });
}
