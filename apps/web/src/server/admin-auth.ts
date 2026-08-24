import { headers as nextHeaders } from "next/headers";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { logVerificationAudit } from "@/server/verification-audit";

type StaffCheckResult = { ok: true; userId: string } | { ok: false; status: 401 | 403 };

// The one real authorization check behind both `requireStaffSession` (API
// routes) and `requireStaffPage` (server-component pages) below — re-reads
// `role` straight from the database on every call rather than trusting
// whatever the session object reports. Better-Auth's session cookie is
// never re-verified against live user data mid-session by anything else in
// this app, so a role change (or, eventually, revoking someone's staff
// access) must take effect on the very next request, not whenever a stale
// session happens to refresh. If a narrower permission than the broad
// "staff" role is ever needed (e.g. a `verification_reviewer`-only
// permission separate from full staff), this is the one function that
// would grow that check — every caller already goes through here, not a
// scattered per-route check.
//
// Every denial where we actually know who was asking (a real, signed-in,
// non-staff account) is audit-logged — a pure 401 (nobody signed in at
// all) is not, since that's unboundedly spammable by anyone with no
// account and would just be noise, not a security signal.
async function checkStaff(headers: Headers, pathname: string): Promise<StaffCheckResult> {
  const session = await auth.api.getSession({ headers });
  if (!session) {
    return { ok: false, status: 401 };
  }

  const user = await db
    .selectFrom("user")
    .select("role")
    .where("id", "=", session.user.id)
    .executeTakeFirst();

  if (user?.role !== "staff") {
    await logVerificationAudit({ actorId: session.user.id, action: "access_denied", detail: pathname });
    return { ok: false, status: 403 };
  }

  return { ok: true, userId: session.user.id };
}

// For every /api/admin/* route — independent of proxy.ts's route-level
// gate and the page's own gate below (see admin-auth.ts's module doc).
export async function requireStaffSession(request: Request): Promise<StaffCheckResult> {
  return checkStaff(request.headers, new URL(request.url).pathname);
}

// For the /admin/verification server-component pages themselves — same
// check, called with `next/headers`'s `headers()` instead of a `Request`
// object, since a page component doesn't receive one.
export async function requireStaffPage(pathname: string): Promise<StaffCheckResult> {
  return checkStaff(await nextHeaders(), pathname);
}
