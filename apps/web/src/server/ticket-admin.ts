import { db } from "@/server/db/client";

export type TicketType = "problem" | "feature";
export type TicketStatus = "open" | "closed";

export const TICKETS_PAGE_SIZE = 10;

export type AdminTicketRow = {
  id: string;
  type: TicketType;
  message: string;
  status: TicketStatus;
  createdAt: Date;
  resolvedAt: Date | null;
  userId: string;
  userName: string;
  userEmail: string;
  userImage: string | null;
};

// One query serves both queue screens (Figma 390:397 Problem Reports and
// 390:574 Feature Requests are the same layout over supportTicket.type).
// Open tickets oldest-first (a queue), closed newest-first (a history).
export async function listTickets(
  type: TicketType,
  status: TicketStatus,
  page = 1,
): Promise<{ tickets: AdminTicketRow[]; total: number }> {
  const safePage = Math.max(1, page);
  const base = db
    .selectFrom("supportTicket")
    .where("supportTicket.type", "=", type)
    .where("supportTicket.status", "=", status);

  const [rows, counted] = await Promise.all([
    base
      .innerJoin("user", "user.id", "supportTicket.userId")
      .select([
        "supportTicket.id",
        "supportTicket.type",
        "supportTicket.message",
        "supportTicket.status",
        "supportTicket.createdAt",
        "supportTicket.resolvedAt",
        "user.id as userId",
        "user.name as userName",
        "user.email as userEmail",
        "user.image as userImage",
      ])
      .orderBy("supportTicket.createdAt", status === "open" ? "asc" : "desc")
      .limit(TICKETS_PAGE_SIZE)
      .offset((safePage - 1) * TICKETS_PAGE_SIZE)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as("count")).executeTakeFirst(),
  ]);

  return {
    tickets: rows.map((row) => ({
      ...row,
      createdAt: new Date(row.createdAt),
      resolvedAt: row.resolvedAt ? new Date(row.resolvedAt) : null,
    })),
    total: Number(counted?.count ?? 0),
  };
}
