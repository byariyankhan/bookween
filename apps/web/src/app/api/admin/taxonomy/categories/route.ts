import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";
import { slugify } from "@/server/taxonomy";

// Add a primary category (Figma follow-up: the founder's Categories
// screen). The slug is minted from the label once and is permanent — the
// label stays editable, the slug is what posts and interests store.
export async function POST(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const body = (await request.json().catch(() => ({}))) as { label?: unknown };
  const label = typeof body.label === "string" ? body.label.trim() : "";
  if (label.length < 2 || label.length > 60) {
    return NextResponse.json({ error: "Category name must be 2–60 characters." }, { status: 400 });
  }
  const slug = slugify(label);
  if (!slug) {
    return NextResponse.json({ error: "That name doesn't produce a usable slug." }, { status: 400 });
  }

  const existing = await db
    .selectFrom("contentCategory")
    .select("slug")
    .where("slug", "=", slug)
    .executeTakeFirst();
  if (existing) {
    return NextResponse.json({ error: `A category with the slug "${slug}" already exists.` }, { status: 409 });
  }

  const maxOrder = await db
    .selectFrom("contentCategory")
    .select(({ fn }) => fn.max("sortOrder").as("max"))
    .executeTakeFirst();

  await db
    .insertInto("contentCategory")
    .values({ slug, label, sortOrder: Number(maxOrder?.max ?? 0) + 1 })
    .execute();

  return NextResponse.json({ ok: true, slug });
}
