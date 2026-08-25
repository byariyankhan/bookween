import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";

// Edit (label / move to another primary / activate) or delete one topic.
// Deleting removes it from pickers and matching for new content; posts
// already tagged with it keep the slug as inert history.
export async function PATCH(
  request: Request,
  { params }: RouteContext<"/api/admin/taxonomy/topics/[slug]">,
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    label?: unknown;
    primary?: unknown;
    isActive?: unknown;
  };

  const updates: { label?: string; primary?: string; isActive?: boolean } = {};
  if (typeof body.label === "string") {
    const label = body.label.trim();
    if (label.length < 2 || label.length > 60) {
      return NextResponse.json({ error: "Topic name must be 2–60 characters." }, { status: 400 });
    }
    updates.label = label;
  }
  if (typeof body.primary === "string") {
    const category = await db
      .selectFrom("contentCategory")
      .select("slug")
      .where("slug", "=", body.primary)
      .executeTakeFirst();
    if (!category) {
      return NextResponse.json({ error: "Pick a real primary category." }, { status: 400 });
    }
    updates.primary = body.primary;
  }
  if (typeof body.isActive === "boolean") updates.isActive = body.isActive;
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const updated = await db
    .updateTable("contentTopic")
    .set(updates)
    .where("slug", "=", slug)
    .returning("slug")
    .executeTakeFirst();
  if (!updated) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/admin/taxonomy/topics/[slug]">,
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }
  const { slug } = await params;
  const deleted = await db
    .deleteFrom("contentTopic")
    .where("slug", "=", slug)
    .returning("slug")
    .executeTakeFirst();
  if (!deleted) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
