import { db } from "@/server/db/client";

// Everything behind the dashboard's Overview screen. Every number here is a
// real query — the Figma frame shows illustrative figures (12,847 users,
// +12%), but this project's standing rule is that an honest zero beats a
// plausible-looking fake, so the cards render whatever the database actually
// holds, including small or flat numbers on a young platform.
//
// The one exception is deliberate and marked as such: subscriptions and paid
// memberships have no backend at all yet (no plans table, no subscribers, no
// payment provider), so those two cards report `launched: false` and the UI
// renders an explicit not-live state instead of inventing a funnel.

const WINDOW_DAYS = 30;

export type Trend =
  // A real percentage change between the last 30 days and the 30 before it.
  | { kind: "change"; percent: number }
  // Activity this window, none in the one before — a percentage would be a
  // division by zero, and "+∞%" is not a number anyone can act on.
  | { kind: "new"; count: number }
  // Nothing in either window. Rendered as a plain dash, not a fake 0%.
  | { kind: "flat" };

export type OverviewStat = {
  total: number;
  trend: Trend;
};

export type RecentUser = {
  id: string;
  name: string;
  email: string;
  code: string | null;
  type: "Reader" | "Writer";
  joinedAt: Date;
  status: "active" | "suspended";
};

export type AdminOverview = {
  totalUsers: OverviewStat;
  activeAuthors: OverviewStat;
  publishedArticles: OverviewStat;
  recentUsers: RecentUser[];
  // No subscription/membership backend exists yet — see the module note.
  subscriptions: { launched: false };
  memberships: { launched: false };
};

function windowBounds() {
  const now = Date.now();
  return {
    currentStart: new Date(now - WINDOW_DAYS * 24 * 60 * 60 * 1000),
    previousStart: new Date(now - 2 * WINDOW_DAYS * 24 * 60 * 60 * 1000),
  };
}

function trendFrom(current: number, previous: number): Trend {
  if (previous === 0) {
    return current === 0 ? { kind: "flat" } : { kind: "new", count: current };
  }
  return { kind: "change", percent: Math.round(((current - previous) / previous) * 100) };
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const { currentStart, previousStart } = windowBounds();

  const [users, authors, articles, recentRows] = await Promise.all([
    // Every registered account, and how many arrived in each window.
    db
      .selectFrom("user")
      .select(({ fn, eb }) => [
        fn.countAll<string>().as("total"),
        fn
          .count<string>("id")
          .filterWhere("createdAt", ">=", currentStart)
          .as("current"),
        fn
          .count<string>("id")
          .filterWhere(eb.and([eb("createdAt", ">=", previousStart), eb("createdAt", "<", currentStart)]))
          .as("previous"),
      ])
      .executeTakeFirst(),

    // "Active Authors" = accounts a staff decision actually verified as
    // writers, minus anyone currently suspended. The trend uses the approval
    // timestamp, which is the only real "became an author" date we store.
    db
      .selectFrom("profile")
      .innerJoin("user", "user.id", "profile.userId")
      .leftJoin("verificationApplication", (join) =>
        join
          .onRef("verificationApplication.userId", "=", "profile.userId")
          .on("verificationApplication.status", "=", "approved"),
      )
      .select(({ fn, eb }) => [
        fn.count<string>("profile.userId").distinct().as("total"),
        fn
          .count<string>("profile.userId")
          .distinct()
          .filterWhere("verificationApplication.reviewedAt", ">=", currentStart)
          .as("current"),
        fn
          .count<string>("profile.userId")
          .distinct()
          .filterWhere(
            eb.and([
              eb("verificationApplication.reviewedAt", ">=", previousStart),
              eb("verificationApplication.reviewedAt", "<", currentStart),
            ]),
          )
          .as("previous"),
      ])
      .where("profile.verifiedCategory", "is not", null)
      .where("user.status", "=", "active")
      .executeTakeFirst(),

    // Published posts only — drafts are not "Articles Published".
    db
      .selectFrom("post")
      .select(({ fn, eb }) => [
        fn.count<string>("id").filterWhere("publishedAt", "is not", null).as("total"),
        fn.count<string>("id").filterWhere("publishedAt", ">=", currentStart).as("current"),
        fn
          .count<string>("id")
          .filterWhere(eb.and([eb("publishedAt", ">=", previousStart), eb("publishedAt", "<", currentStart)]))
          .as("previous"),
      ])
      .executeTakeFirst(),

    db
      .selectFrom("user")
      .leftJoin("profile", "profile.userId", "user.id")
      .select([
        "user.id",
        "user.name",
        "user.email",
        "user.status",
        "user.createdAt",
        "profile.code",
        "profile.verifiedCategory",
      ])
      .orderBy("user.createdAt", "desc")
      .limit(5)
      .execute(),
  ]);

  const stat = (row?: { total: string; current: string; previous: string }): OverviewStat => ({
    total: Number(row?.total ?? 0),
    trend: trendFrom(Number(row?.current ?? 0), Number(row?.previous ?? 0)),
  });

  return {
    totalUsers: stat(users),
    activeAuthors: stat(authors),
    publishedArticles: stat(articles),
    recentUsers: recentRows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      code: row.code,
      type: row.verifiedCategory ? "Writer" : "Reader",
      joinedAt: new Date(row.createdAt),
      status: row.status,
    })),
    subscriptions: { launched: false },
    memberships: { launched: false },
  };
}
