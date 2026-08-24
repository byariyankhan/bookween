import { db } from "@/server/db/client";

export type VerificationStatus = "pending" | "approved" | "rejected";

// Shared by both the /api/admin/verification/* routes and the
// /admin/verification server-component pages, so the query/shape isn't
// duplicated between the two (the pages call this directly — a page
// component fetching its own app's API route over HTTP would be an
// unnecessary round trip, not something any other page in this app does).
export async function listApplications(status: VerificationStatus) {
  return db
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
      "verificationApplication.status",
      "verificationApplication.createdAt",
      "verificationApplication.reviewedAt",
      "user.id as applicantId",
      "user.name as applicantName",
      "user.image as applicantImage",
      "profile.code as applicantCode",
    ])
    .where("verificationApplication.status", "=", status)
    .orderBy("verificationApplication.createdAt", "asc")
    .execute();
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

  return { application, documents };
}
