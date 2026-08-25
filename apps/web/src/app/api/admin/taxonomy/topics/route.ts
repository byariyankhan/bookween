import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";
import { slugify } from "@/server/taxonomy";

// Add a topic tag under a primary category.
export async function POST(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const body = (await request.json().catch(() => ({}))) as { label?: unknown; primary?: unknown };
  const label = typeof body.label === "string" ? body.label.trim() : "";
  const primary = typeof body.primary === "string" ? body.primary : "";
  if (label.length < 2 || label.length > 60) {
    return NextResponse.json({ error: "Topic name must be 2–60 characters." }, { status: 400 });
  }

  const category = await db
    .selectFrom("contentCategory")
    .select("slug")
    .where("slug", "=", primary)
    .executeTakeFirst();
  if (!category) {
    return NextResponse.json({ error: "Pick a real primary category." }, { status: 400 });
  }

  const slug = slugify(label);
  if (!slug) {
    return NextResponse.json({ error: "That name doesn't produce a usable slug." }, { status: 400 });
  }
  const existing = await db
    .selectFrom("contentTopic")
    .select("slug")
    .where("slug", "=", slug)
    .executeTakeFirst();
  if (existing) {
    return NextResponse.json({ error: `A topic with the slug "${slug}" already exists.` }, { status: 409 });
  }

  await db.insertInto("contentTopic").values({ slug, label, primary }).execute();
  return NextResponse.json({ ok: true, slug });
}
