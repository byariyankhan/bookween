import { db } from "@/server/db/client";

export type VerificationCategory = {
  slug: string;
  name: string;
  publicLabel: string;
  meaning: string;
  criteria: string;
  // Admin override for the writer profile's Services-tab label (0058);
  // null = the automatic Books/Portfolio/Services mapping.
  servicesLabel: string | null;
  isActive: boolean;
  applicationsOpen: boolean;
  sortOrder: number;
};

// The DB-managed category system (0042) — the admin Categories screen
// edits these rows; everything else (apply form, application validation,
// badges) reads them. Nothing outside the seed migration hard-codes the
// category list anymore.
export async function listVerificationCategories(options?: {
  openForApplicationsOnly?: boolean;
}): Promise<VerificationCategory[]> {
  let query = db
    .selectFrom("verificationCategory")
    .selectAll()
    .orderBy("sortOrder", "asc")
    .orderBy("name", "asc");
  if (options?.openForApplicationsOnly) {
    query = query.where("isActive", "=", true).where("applicationsOpen", "=", true);
  }
  return query.execute();
}

export async function getVerificationCategory(slug: string): Promise<VerificationCategory | null> {
  const row = await db
    .selectFrom("verificationCategory")
    .selectAll()
    .where("slug", "=", slug)
    .executeTakeFirst();
  return row ?? null;
}

export type AdminVerificationCategory = VerificationCategory & {
  verifiedCount: number;
  pendingApplications: number;
};

// The admin Categories listing — every category (active or not) with its
// real verified-writer and pending-application counts.
export async function listVerificationCategoriesForAdmin(): Promise<AdminVerificationCategory[]> {
  const rows = await db
    .selectFrom("verificationCategory")
    .selectAll()
    .select((eb) => [
      eb
        .selectFrom("profile")
        .select((inner) => inner.fn.countAll<string>().as("c"))
        .whereRef("profile.verifiedCategory", "=", "verificationCategory.slug")
        .as("verifiedCount"),
      eb
        .selectFrom("verificationApplication")
        .select((inner) => inner.fn.countAll<string>().as("c"))
        .whereRef("verificationApplication.category", "=", "verificationCategory.slug")
        .where("verificationApplication.status", "=", "pending")
        .as("pendingApplications"),
    ])
    .orderBy("sortOrder", "asc")
    .execute();

  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    publicLabel: row.publicLabel,
    meaning: row.meaning,
    criteria: row.criteria,
    servicesLabel: row.servicesLabel,
    isActive: row.isActive,
    applicationsOpen: row.applicationsOpen,
    sortOrder: row.sortOrder,
    verifiedCount: Number(row.verifiedCount ?? 0),
    pendingApplications: Number(row.pendingApplications ?? 0),
  }));
}
