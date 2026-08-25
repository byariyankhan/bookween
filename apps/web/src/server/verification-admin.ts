import { db } from "@/server/db/client";
import { estimateReadMinutesRaw } from "@/lib/feed-format";

export type VerificationStatus = "pending" | "approved" | "rejected";
export type VerificationQueueFilter = VerificationStatus | "all";

export const VERIFICATION_QUEUE_PAGE_SIZE = 10;

// Shared by both the /api/admin/verification/* routes and the
// /admin/verification server-component pages, so the query/shape isn't
// duplicated between the two (the pages call this directly — a page
// component fetching its own app's API route over HTTP would be an
// unnecessary round trip, not something any other page in this app does).
// Paginated since the dashboard redesign (Figma 390:10) — pending oldest
// first (a review queue), decided newest first (a history).
export async function listApplications(filter: VerificationQueueFilter, page = 1) {
  const safePage = Math.max(1, page);

  let base = db
    .selectFrom("verificationApplication")
    .innerJoin("user", "user.id", "verificationApplication.userId")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin(
      "verificationCategory",
      "verificationCategory.slug",
      "verificationApplication.category",
    );
  if (filter !== "all") {
    base = base.where("verificationApplication.status", "=", filter);
  }

  const [applications, counted] = await Promise.all([
    base
      .select([
        "verificationApplication.id",
        "verificationApplication.category",
        "verificationCategory.name as categoryName",
        "verificationApplication.status",
        "verificationApplication.notes",
        "verificationApplication.createdAt",
        "verificationApplication.reviewedAt",
        "user.id as applicantId",
        "user.name as applicantName",
        "user.email as applicantEmail",
        "user.image as applicantImage",
        "profile.code as applicantCode",
      ])
      .orderBy(
        "verificationApplication.createdAt",
        filter === "pending" ? "asc" : "desc",
      )
      .limit(VERIFICATION_QUEUE_PAGE_SIZE)
      .offset((safePage - 1) * VERIFICATION_QUEUE_PAGE_SIZE)
      .execute(),
    base
      .select(({ fn }) => fn.countAll<string>().as("count"))
      .executeTakeFirst(),
  ]);

  return { applications, total: Number(counted?.count ?? 0) };
}

// The three headline counts on the queue screen — one grouped query.
export async function getVerificationStats() {
  const rows = await db
    .selectFrom("verificationApplication")
    .select(({ fn }) => ["status", fn.countAll<string>().as("count")])
    .groupBy("status")
    .execute();

  const byStatus = new Map(rows.map((row) => [row.status, Number(row.count)]));
  return {
    pending: byStatus.get("pending") ?? 0,
    approved: byStatus.get("approved") ?? 0,
    rejected: byStatus.get("rejected") ?? 0,
  };
}

export async function getApplicationDetail(id: string) {
  const application = await db
    .selectFrom("verificationApplication")
    .innerJoin("user", "user.id", "verificationApplication.userId")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin(
      "verificationCategory",
      "verificationCategory.slug",
      "verificationApplication.category",
    )
    .select([
      "verificationApplication.id",
      "verificationApplication.category",
      "verificationCategory.name as categoryName",
      "verificationApplication.notes",
      "verificationApplication.status",
      "verificationApplication.createdAt",
      "verificationApplication.reviewedAt",
      "verificationApplication.decisionReason",
      "verificationApplication.reviewerId",
      "user.id as applicantId",
      "user.name as applicantName",
      "user.email as applicantEmail",
      "user.image as applicantImage",
      "user.createdAt as applicantMemberSince",
      "profile.code as applicantCode",
      "profile.bio as applicantBio",
    ])
    .where("verificationApplication.id", "=", id)
    .executeTakeFirst();

  if (!application) return null;

  const documents = await db
    .selectFrom("verificationDocument")
    .select(["id", "fileName", "contentType", "byteSize"])
    .where("applicationId", "=", id)
    .execute();

  const stats = await getApplicantPlatformStats(application.applicantId);

  return { application, documents, stats };
}

// The detail screen's "Platform Activity" card (Figma 392:4) — every
// number is real. "Avg. focus time" is the same honestly-labelled figure
// the public reader profile shows: the average ESTIMATED length of the
// articles this person actually read (word-count/200wpm), not measured
// time-on-page — no such tracking exists. Reads are capped at the latest
// 200 rows for the average so one heavy reader can't make the review page
// slow (the count itself is exact).
export async function getApplicantPlatformStats(userId: string) {
  const [readCount, commentCount, bookmarkCount, recentReads] = await Promise.all([
    db
      .selectFrom("postRead")
      .select(({ fn }) => fn.countAll<string>().as("count"))
      .where("userId", "=", userId)
      .executeTakeFirst(),
    db
      .selectFrom("comment")
      .select(({ fn }) => fn.countAll<string>().as("count"))
      .where("authorId", "=", userId)
      .executeTakeFirst(),
    db
      .selectFrom("bookmark")
      .select(({ fn }) => fn.countAll<string>().as("count"))
      .where("userId", "=", userId)
      .executeTakeFirst(),
    db
      .selectFrom("postRead")
      .innerJoin("post", "post.id", "postRead.postId")
      .select(["post.content"])
      .where("postRead.userId", "=", userId)
      .orderBy("postRead.createdAt", "desc")
      .limit(200)
      .execute(),
  ]);

  const avgFocusMinutes =
    recentReads.length === 0
      ? 0
      : recentReads.reduce((sum, row) => sum + estimateReadMinutesRaw(row.content), 0) /
        recentReads.length;

  return {
    articlesRead: Number(readCount?.count ?? 0),
    avgFocusMinutes,
    commentsPosted: Number(commentCount?.count ?? 0),
    bookmarkedItems: Number(bookmarkCount?.count ?? 0),
  };
}
