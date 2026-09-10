import { sql, type ExpressionBuilder } from "kysely";
import { db } from "@/server/db/client";
import type { Database } from "@/server/db/schema";

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  lastSeenAt: Date | null;
  status: "active" | "suspended";
  statusReason: string | null;
  code: string | null;
  verifiedCategory: string | null;
  verifiedCategoryName: string | null;
  // The category their most recent APPROVED application was for. Only
  // interesting once `verifiedCategory` is null: it is what the dashboard
  // puts back when writing access is restored, so restoring returns the
  // permission they were actually approved for rather than one an admin
  // picked from a menu.
  restorableCategory: string | null;
  monetized: boolean;
  articleCount: number;
  followerCount: number;
  createdAt: Date;
};

// "Role" here is purely the site-side Reader/Writer distinction
// (verifiedCategory set or not). Dashboard staff are a separate identity
// system (adminUser, 0052) and never appear as a role on this listing —
// the legacy user.role column is historical data, not an access level.
export type AdminUserFilters = {
  query?: string;
  role?: "reader" | "writer";
  status?: "active" | "suspended";
  page?: number;
};

export const ADMIN_USERS_PAGE_SIZE = 25;

// The admin Users listing — filtered, searched, and paginated in
// Postgres, never by shipping every row to the browser. Counts come from
// correlated subqueries so the 1:1 user/profile join can't fan out.
export async function listAdminUsers(filters: AdminUserFilters): Promise<{
  users: AdminUserRow[];
  total: number;
  page: number;
  pageCount: number;
}> {
  const page = Math.max(1, filters.page ?? 1);

  // One filter expression, applied to both the page query and the count
  // query, so the two can never drift apart.
  const matches = (eb: ExpressionBuilder<Database, "user" | "profile">) => {
    const conditions = [];
    if (filters.query) {
      const like = `%${filters.query}%`;
      conditions.push(
        eb.or([eb("user.name", "ilike", like), eb("user.email", "ilike", like)]),
      );
    }
    if (filters.role === "writer") conditions.push(eb("profile.verifiedCategory", "is not", null));
    if (filters.role === "reader") conditions.push(eb("profile.verifiedCategory", "is", null));
    if (filters.status) conditions.push(eb("user.status", "=", filters.status));
    return eb.and(conditions);
  };

  const baseQuery = db
    .selectFrom("user")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin("verificationCategory", "verificationCategory.slug", "profile.verifiedCategory");

  const [rows, totalRow] = await Promise.all([
    baseQuery
      .select((eb) => [
        "user.id",
        "user.name",
        "user.email",
        "user.image",
        "user.lastSeenAt",
        "user.status",
        "user.statusReason",
        "user.createdAt",
        "profile.code",
        "profile.verifiedCategory",
        "verificationCategory.name as verifiedCategoryName",
        eb
          .selectFrom("post")
          .select((inner) => inner.fn.countAll<string>().as("c"))
          .whereRef("post.authorId", "=", "user.id")
          .where("post.publishedAt", "is not", null)
          .as("articleCount"),
        eb
          .selectFrom("follow")
          .select((inner) => inner.fn.countAll<string>().as("c"))
          .whereRef("follow.followingId", "=", "user.id")
          .as("followerCount"),
        eb
          .selectFrom("verificationApplication")
          .select("verificationApplication.category")
          .whereRef("verificationApplication.userId", "=", "user.id")
          .where("verificationApplication.status", "=", "approved")
          .orderBy("verificationApplication.reviewedAt", "desc")
          .limit(1)
          .as("restorableCategory"),
      ])
      .where(matches)
      .orderBy("user.createdAt", "desc")
      .limit(ADMIN_USERS_PAGE_SIZE)
      .offset((page - 1) * ADMIN_USERS_PAGE_SIZE)
      .execute(),
    baseQuery
      .select(sql<string>`count(*)`.as("total"))
      .where(matches)
      .executeTakeFirstOrThrow(),
  ]);

  const total = Number(totalRow.total);

  return {
    users: rows.map((row) => ({
      id: row.id,
      name: row.name,
      image: row.image,
      lastSeenAt: row.lastSeenAt ? new Date(row.lastSeenAt) : null,
      email: row.email,
      status: row.status,
      statusReason: row.statusReason,
      code: row.code,
      verifiedCategory: row.verifiedCategory,
      verifiedCategoryName: row.verifiedCategoryName,
      restorableCategory: row.restorableCategory ?? null,
      monetized: row.verifiedCategory != null,
      articleCount: Number(row.articleCount ?? 0),
      followerCount: Number(row.followerCount ?? 0),
      createdAt: new Date(row.createdAt),
    })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE)),
  };
}
