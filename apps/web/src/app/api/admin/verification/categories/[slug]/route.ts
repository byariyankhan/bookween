import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";

const TEXT_LIMITS: Record<string, number> = {
  name: 80,
  publicLabel: 80,
  meaning: 2000,
  criteria: 2000,
};

// Staff edit of one verification category — the "Verification
// Categories" half of the admin model (distinct from reviewing
// individual Requests). Slug is the stable identity and can't change;
// everything display/policy-level can. Deactivating or closing a
// category never touches already-verified writers — it only stops NEW
// applications (the application-submit route reads these flags fresh).
export async function PATCH(
  request: Request,
  { params }: RouteContext<"/api/admin/verification/categories/[slug]">,
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const { slug } = await params;
  const body = (await request.json()) as Record<string, unknown>;

  const updates: Record<string, string | boolean | number | null> = {};

  for (const field of ["name", "publicLabel", "meaning", "criteria"] as const) {
    if (body[field] === undefined) continue;
    const value = typeof body[field] === "string" ? (body[field] as string).trim() : "";
    if (value.length === 0 || value.length > TEXT_LIMITS[field]) {
      return NextResponse.json(
        { error: `${field} must be 1–${TEXT_LIMITS[field]} characters.` },
        { status: 400 },
      );
    }
    updates[field] = value;
  }

  // Per-category override for the writer profile's Services-tab label
  // (0058) — empty string clears it back to the automatic mapping.
  if (body.servicesLabel !== undefined) {
    if (typeof body.servicesLabel !== "string") {
      return NextResponse.json({ error: "servicesLabel must be a string." }, { status: 400 });
    }
    const label = body.servicesLabel.trim();
    if (label.length > 30) {
      return NextResponse.json(
        { error: "servicesLabel must be at most 30 characters." },
        { status: 400 },
      );
    }
    updates.servicesLabel = label === "" ? null : label;
  }

  for (const field of ["isActive", "applicationsOpen"] as const) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "boolean") {
      return NextResponse.json({ error: `${field} must be a boolean.` }, { status: 400 });
    }
    updates[field] = body[field] as boolean;
  }

  if (body.sortOrder !== undefined) {
    if (typeof body.sortOrder !== "number" || !Number.isInteger(body.sortOrder)) {
      return NextResponse.json({ error: "sortOrder must be an integer." }, { status: 400 });
    }
    updates.sortOrder = body.sortOrder;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update." }, { status: 400 });
  }

  const updated = await db
    .updateTable("verificationCategory")
    .set(updates)
    .where("slug", "=", slug)
    .returning("slug")
    .executeTakeFirst();

  if (!updated) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
