import {
  MONETIZATION_MIN_FOLLOWERS,
  MONETIZATION_MIN_QUALIFIED_VIEWS,
} from "@/lib/earnings";
import { db } from "@/server/db/client";
import { getMonetizationSummary } from "@/server/earnings";

export type MonetizationApplicationStatus = "pending" | "approved" | "rejected";

// What the /monetization surfaces route on — the caller's own state only
// (see /api/monetization/status): is this account a verified writer at
// all, has staff approved monetization, and where does their latest
// application stand.
export type MonetizationStatus = {
  isWriter: boolean;
  monetized: boolean;
  applicationStatus: MonetizationApplicationStatus | null;
};

export async function getMonetizationStatus(userId: string): Promise<MonetizationStatus> {
  const [profile, latestApplication] = await Promise.all([
    db
      .selectFrom("profile")
      .select(["verifiedCategory", "monetizedAt"])
      .where("userId", "=", userId)
      .executeTakeFirst(),
    db
      .selectFrom("monetizationApplication")
      .select("status")
      .where("userId", "=", userId)
      .orderBy("createdAt", "desc")
      .executeTakeFirst(),
  ]);

  return {
    isWriter: Boolean(profile?.verifiedCategory),
    monetized: profile?.monetizedAt != null,
    applicationStatus: latestApplication?.status ?? null,
  };
}

export type AdminMonetizationApplication = {
  id: string;
  userId: string;
  status: MonetizationApplicationStatus;
  createdAt: Date;
  reviewedAt: Date | null;
  decisionReason: string | null;
  applicantName: string;
  applicantEmail: string;
  applicantImage: string | null;
  applicantCode: string | null;
  verifiedCategory: string | null;
  verifiedCategoryName: string | null;
  followerCount: number;
  qualifiedViews: number;
  meetsThresholds: boolean;
};

// The staff queue, with each applicant's LIVE numbers computed fresh (not
// stored on the application) — "requirements complete" is something staff
// verify against reality at review time, never a client claim. Volume is
// tiny, so a summary computation per row is fine. "all" (Figma 478:6's All
// tab) lists every application; pending sorts oldest-first (a queue),
// everything else newest-first (a history), same convention as the
// verification queue.
export async function listMonetizationApplications(
  status: MonetizationApplicationStatus | "all",
): Promise<AdminMonetizationApplication[]> {
  let base = db
    .selectFrom("monetizationApplication")
    .innerJoin("user", "user.id", "monetizationApplication.userId")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin("verificationCategory", "verificationCategory.slug", "profile.verifiedCategory")
    .select([
      "monetizationApplication.id",
      "monetizationApplication.userId",
      "monetizationApplication.status",
      "monetizationApplication.createdAt",
      "monetizationApplication.reviewedAt",
      "monetizationApplication.decisionReason",
      "user.name as applicantName",
      "user.email as applicantEmail",
      "user.image as applicantImage",
      "profile.code as applicantCode",
      "profile.verifiedCategory",
      "verificationCategory.name as verifiedCategoryName",
    ]);
  if (status !== "all") {
    base = base.where("monetizationApplication.status", "=", status);
  }
  const rows = await base
    .orderBy("monetizationApplication.createdAt", status === "pending" ? "asc" : "desc")
    .execute();

  return Promise.all(
    rows.map(async (row) => {
      const summary = await getMonetizationSummary(row.userId);
      const meets =
        summary.followerCount >= MONETIZATION_MIN_FOLLOWERS &&
        summary.qualifiedViewsTotal >= MONETIZATION_MIN_QUALIFIED_VIEWS;
      return {
        id: row.id,
        userId: row.userId,
        status: row.status,
        createdAt: new Date(row.createdAt),
        reviewedAt: row.reviewedAt ? new Date(row.reviewedAt) : null,
        decisionReason: row.decisionReason,
        applicantName: row.applicantName,
        applicantEmail: row.applicantEmail,
        applicantImage: row.applicantImage,
        applicantCode: row.applicantCode,
        verifiedCategory: row.verifiedCategory,
        verifiedCategoryName: row.verifiedCategoryName,
        followerCount: summary.followerCount,
        qualifiedViews: summary.qualifiedViewsTotal,
        meetsThresholds: meets,
      };
    }),
  );
}
