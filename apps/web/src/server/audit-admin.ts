import { db } from "@/server/db/client";

export const AUDIT_PAGE_SIZE = 20;

// Which side of the desk an audit action comes from. `submitted` and
// `document_uploaded` are applicant (site-user) actions; decisions and
// document views are admin actions; `access_denied` is a signed-in
// non-admin probing an admin surface — its own category because it's the
// security-relevant one.
export type AuditCategory = "admin" | "user" | "denied";
export type AuditFilter = AuditCategory | "all";

const CATEGORY_BY_ACTION: Record<string, AuditCategory> = {
  approved: "admin",
  rejected: "admin",
  document_viewed: "admin",
  submitted: "user",
  document_uploaded: "user",
  access_denied: "denied",
};

const ACTIONS_BY_CATEGORY: Record<AuditCategory, string[]> = {
  admin: ["approved", "rejected", "document_viewed"],
  user: ["submitted", "document_uploaded"],
  denied: ["access_denied"],
};

export type AuditLogRow = {
  id: string;
  applicationId: string | null;
  action: string;
  category: AuditCategory;
  detail: string | null;
  createdAt: Date;
  // Resolved from actorId against BOTH identity systems: an adminUser
  // email for post-0052 admin actions, a site user's name for applicant
  // actions (and pre-0052 staff decisions, whose actorId is a legacy
  // user id). Whatever no longer resolves shows as an unknown actor
  // rather than a guess.
  actorLabel: string;
  applicantName: string | null;
};

export async function listAuditEvents(
  filter: AuditFilter,
  page = 1,
): Promise<{ events: AuditLogRow[]; total: number }> {
  const safePage = Math.max(1, page);
  let base = db.selectFrom("verificationAuditLog");
  if (filter !== "all") {
    base = base.where("verificationAuditLog.action", "in", ACTIONS_BY_CATEGORY[filter]);
  }

  const [rows, counted] = await Promise.all([
    base
      .selectAll()
      .orderBy("createdAt", "desc")
      .limit(AUDIT_PAGE_SIZE)
      .offset((safePage - 1) * AUDIT_PAGE_SIZE)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as("count")).executeTakeFirst(),
  ]);

  const total = Number(counted?.count ?? 0);
  if (rows.length === 0) return { events: [], total };

  const actorIds = [...new Set(rows.map((row) => row.actorId))];
  const applicationIds = [
    ...new Set(rows.map((row) => row.applicationId).filter((id): id is string => id !== null)),
  ];

  const [admins, users, applications] = await Promise.all([
    db.selectFrom("adminUser").select(["id", "email"]).where("id", "in", actorIds).execute(),
    db.selectFrom("user").select(["id", "name"]).where("id", "in", actorIds).execute(),
    applicationIds.length > 0
      ? db
          .selectFrom("verificationApplication")
          .innerJoin("user", "user.id", "verificationApplication.userId")
          .select(["verificationApplication.id", "user.name as applicantName"])
          .where("verificationApplication.id", "in", applicationIds)
          .execute()
      : Promise.resolve([]),
  ]);

  const adminById = new Map(admins.map((row) => [row.id, row.email]));
  const userById = new Map(users.map((row) => [row.id, row.name]));
  const applicantByApplication = new Map(applications.map((row) => [row.id, row.applicantName]));

  return {
    events: rows.map((row) => ({
      id: row.id,
      applicationId: row.applicationId,
      action: row.action,
      category: CATEGORY_BY_ACTION[row.action] ?? "user",
      detail: row.detail,
      createdAt: new Date(row.createdAt),
      actorLabel:
        adminById.get(row.actorId) ?? userById.get(row.actorId) ?? "(account deleted)",
      applicantName: row.applicationId
        ? (applicantByApplication.get(row.applicationId) ?? null)
        : null,
    })),
    total,
  };
}

// The four headline cards — one grouped query.
export async function getAuditStats() {
  const rows = await db
    .selectFrom("verificationAuditLog")
    .select(({ fn }) => ["action", fn.countAll<string>().as("count")])
    .groupBy("action")
    .execute();
  const byAction = new Map(rows.map((row) => [row.action, Number(row.count)]));
  const sum = (actions: string[]) =>
    actions.reduce((total, action) => total + (byAction.get(action) ?? 0), 0);

  return {
    total: [...byAction.values()].reduce((a, b) => a + b, 0),
    admin: sum(ACTIONS_BY_CATEGORY.admin),
    user: sum(ACTIONS_BY_CATEGORY.user),
    denied: sum(ACTIONS_BY_CATEGORY.denied),
  };
}
