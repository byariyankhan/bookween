import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";

// Edit or delete one primary category. The slug never changes (it's the
// stored identity on posts and reader interests); label/active are the
// editable parts. DELETE removes the category and every topic under it
// from the pickers and from validation for NEW content — posts already
// published with the slug keep it as inert history and their cards fall
// back to a readable label, so nothing breaks retroactively.
export async function PATCH(
  request: Request,
  { params }: RouteContext<"/api/admin/taxonomy/categories/[slug]">,
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    label?: unknown;
    isActive?: unknown;
  };

  const updates: { label?: string; isActive?: boolean } = {};
  if (typeof body.label === "string") {
    const label = body.label.trim();
    if (label.length < 2 || label.length > 60) {
      return NextResponse.json({ error: "Category name must be 2–60 characters." }, { status: 400 });
    }
    updates.label = label;
  }
  if (typeof body.isActive === "boolean") updates.isActive = body.isActive;
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const updated = await db
    .updateTable("contentCategory")
    .set(updates)
    .where("slug", "=", slug)
    .returning("slug")
    .executeTakeFirst();
  if (!updated) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/admin/taxonomy/categories/[slug]">,
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }
  const { slug } = await params;

  const deleted = await db.transaction().execute(async (trx) => {
    await trx.deleteFrom("contentTopic").where("primary", "=", slug).execute();
    return trx
      .deleteFrom("contentCategory")
      .where("slug", "=", slug)
      .returning("slug")
      .executeTakeFirst();
  });
  if (!deleted) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
