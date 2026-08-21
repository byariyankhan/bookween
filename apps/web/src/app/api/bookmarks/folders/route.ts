import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const name = body && typeof body === "object" ? (body as Record<string, unknown>).name : null;
  if (typeof name !== "string" || name.trim() === "") {
    return NextResponse.json({ error: "Missing folder name" }, { status: 400 });
  }

  const id = uuidv7();
  await db
    .insertInto("bookmarkFolder")
    .values({ id, userId: session.user.id, name: name.trim().slice(0, 60) })
    .execute();

  return NextResponse.json({ id, name: name.trim().slice(0, 60) });
}
