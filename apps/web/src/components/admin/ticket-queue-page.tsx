import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { TicketsManager } from "@/components/admin/tickets-manager";
import {
  listTickets,
  TICKETS_PAGE_SIZE,
  type TicketStatus,
  type TicketType,
} from "@/server/ticket-admin";

// The shared server shell for the two supportTicket queues — Problem
// Reports (390:397) and Feature Requests (390:574) are the same screen
// over a different `type`, so the tabs/pagination/table live once here
// and the two routes stay thin.
export async function TicketQueuePage({
  type,
  title,
  kindLabel,
  basePath,
  statusParam,
  pageParam,
}: {
  type: TicketType;
  title: string;
  kindLabel: string;
  basePath: string;
  statusParam: string | undefined;
  pageParam: string | undefined;
}) {
  const status: TicketStatus = statusParam === "closed" ? "closed" : "open";
  const page = Number.parseInt(pageParam ?? "1", 10) || 1;

  const [{ tickets, total }, openCount] = await Promise.all([
    listTickets(type, status, page),
    status === "open"
      ? Promise.resolve(null)
      : listTickets(type, "open", 1).then((result) => result.total),
  ]);
  const openTotal = status === "open" ? total : (openCount ?? 0);

  const pageCount = Math.max(1, Math.ceil(total / TICKETS_PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (page - 1) * TICKETS_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * TICKETS_PAGE_SIZE, total);
  const pageHref = (nextPage: number) =>
    `${basePath}?status=${status}${nextPage > 1 ? `&page=${nextPage}` : ""}`;

  return (
    <>
      <AdminPageHeader title={title} />
      <div className="flex flex-col gap-6 p-8">
        <nav className="flex flex-wrap gap-2" aria-label="Ticket status">
          {(["open", "closed"] as const).map((tab) => (
            <Link
              key={tab}
              href={`${basePath}?status=${tab}`}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-[13px] capitalize transition-colors ${
                tab === status
                  ? "border-accent bg-accent font-semibold text-accent-contrast"
                  : "border-admin-border bg-admin-surface font-medium text-text-muted hover:text-text"
              }`}
            >
              {tab}
              {tab === "open" && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                    tab === status
                      ? "border-accent-contrast/40 bg-canvas text-text"
                      : "border-admin-border text-text-muted"
                  }`}
                >
                  {openTotal}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <TicketsManager tickets={tickets} kindLabel={kindLabel} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-text-muted">
            Showing {rangeStart}&ndash;{rangeEnd} of {total.toLocaleString("en-US")}{" "}
            {kindLabel.toLowerCase()}
          </p>
          {pageCount > 1 && (
            <nav className="flex items-center gap-2" aria-label="Pagination">
              {page > 1 ? (
                <Link
                  href={pageHref(page - 1)}
                  className="rounded-md border border-admin-border px-3 py-1.5 text-[13px] font-semibold text-text-muted hover:text-text"
                >
                  Previous
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-md border border-admin-border px-3 py-1.5 text-[13px] font-semibold text-text-faint">
                  Previous
                </span>
              )}
              {page < pageCount ? (
                <Link
                  href={pageHref(page + 1)}
                  className="rounded-md bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover"
                >
                  Next
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-md border border-admin-border px-3 py-1.5 text-[13px] font-semibold text-text-faint">
                  Next
                </span>
              )}
            </nav>
          )}
        </div>
      </div>
    </>
  );
}
