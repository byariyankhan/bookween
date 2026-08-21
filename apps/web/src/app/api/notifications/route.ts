import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getNotificationsForUser } from "@/server/notifications";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const notifications = await getNotificationsForUser(session.user.id);
  return NextResponse.json({ notifications });
}
