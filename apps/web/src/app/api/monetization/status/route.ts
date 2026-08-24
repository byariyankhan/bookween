import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getMonetizationStatus } from "@/server/monetization";

// The caller's own monetization state — what the /monetization surfaces
// route on (non-writer popup vs apply vs progress vs dashboard).
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  return NextResponse.json(await getMonetizationStatus(session.user.id));
}
