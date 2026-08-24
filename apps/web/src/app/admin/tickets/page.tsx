import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TicketActions } from "@/components/admin/ticket-actions";
import { formatShortDate } from "@/lib/feed-format";
import { requireStaffPage } from "@/server/admin-auth";
import { db } from "@/server/db/client";

export const metadata: Metadata = { title: "Support tickets", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type TicketStatus = "open" | "closed";
const TABS: { status: TicketStatus; label: string }[] = [
  { status: "open", label: "Open" },
  { status: "closed", label: "Closed" },
];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// Staff-only, same three-layer gating as the other /admin pages.
export default async function AdminTicketsPage({ searchParams }: PageProps<"/admin/tickets">) {
  const staff = await requireStaffPage("/admin/tickets");
  if (!staff.ok) notFound();

  const params = await searchParams;
  const statusParam = getParam(params.status);
  const status: TicketStatus = TABS.some((tab) => tab.status === statusParam)
    ? (statusParam as TicketStatus)
    : "open";

  const tickets = await db
    .selectFrom("supportTicket")
    .innerJoin("user", "user.id", "supportTicket.userId")
    .select([
      "supportTicket.id",
      "supportTicket.type",
      "supportTicket.message",
      "supportTicket.createdAt",
      "user.name as userName",
      "user.email as userEmail",
    ])
    .where("supportTicket.status", "=", status)
    .orderBy("supportTicket.createdAt", "asc")
    .execute();

  return (
    <main className="mx-auto min-h-screen max-w-[820px] bg-canvas px-6 py-10 text-text">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Support tickets</h1>
        <div className="flex gap-4">
          <Link href="/admin/reports" className="text-sm font-medium text-accent hover:text-accent-hover">
            Reports →
          </Link>
          <Link href="/admin/verification" className="text-sm font-medium text-accent hover:text-accent-hover">
            Verification →
          </Link>
        </div>
      </div>
      <p className="mt-1 text-sm text-text-muted">Feature requests and problem reports from /help.</p>

      <div className="mt-6 flex gap-2 border-b border-border">
        {TABS.map((tab) => (
          <Link
            key={tab.status}
            href={`/admin/tickets?status=${tab.status}`}
            className={`px-3 pb-3 text-sm font-medium transition-colors ${
              tab.status === status ? "border-b-2 border-accent text-text" : "text-text-muted hover:text-text"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-col divide-y divide-border rounded-card border border-border bg-surface">
        {tickets.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-text-muted">No {status} tickets.</p>
        )}
        {tickets.map((ticket) => (
          <div key={ticket.id} className="flex items-start justify-between gap-4 px-4 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text">
                {ticket.type === "feature" ? "Feature request" : "Problem report"}
                <span className="ml-2 text-[11px] font-normal text-text-muted">
                  {ticket.userName} ({ticket.userEmail}) · {formatShortDate(new Date(ticket.createdAt))}
                </span>
              </p>
              <p className="mt-2 whitespace-pre-line text-xs leading-5 text-body">{ticket.message}</p>
            </div>
            {status === "open" && <TicketActions ticketId={ticket.id} />}
          </div>
        ))}
      </div>
    </main>
  );
}
