"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { colorForId, formatRelativeTime } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";

export type TicketRow = {
  id: string;
  type: "problem" | "feature";
  message: string;
  status: "open" | "closed";
  createdAt: Date;
  userId: string;
  userName: string;
  userEmail: string;
  userImage: string | null;
};

// The 390:397 / 390:574 tickets table + right detail drawer, shared by the
// Problem Reports and Feature Requests screens. Close posts to the
// existing close route (admin re-checked, 409 on double-close). The
// frame's "Respond" is a real mailto: to the submitter — no in-app reply
// system exists, and the admin's own mail client is the honest way to
// answer today. The frame's "Assigned to" row is omitted: no assignment
// concept exists.
export function TicketsManager({ tickets, kindLabel }: { tickets: TicketRow[]; kindLabel: string }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null;

  async function closeTicket(ticketId: string) {
    setIsClosing(ticketId);
    setError(null);
    const response = await fetch(`/api/admin/tickets/${ticketId}/close`, { method: "POST" });
    setIsClosing(null);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Something went wrong — try again.");
      return;
    }
    setSelectedId(null);
    router.refresh();
  }

  const titleOf = (message: string) => {
    const firstLine = message.split("\n")[0] ?? message;
    return firstLine.length > 64 ? `${firstLine.slice(0, 64)}…` : firstLine;
  };

  const respondHref = (ticket: TicketRow) =>
    `mailto:${ticket.userEmail}?subject=${encodeURIComponent(
      `Re: your Bookween ${ticket.type === "problem" ? "problem report" : "feature request"}`,
    )}`;

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1 overflow-x-auto rounded-2xl border border-admin-border bg-admin-surface">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-admin-border text-[13px] font-semibold text-text-muted">
              <th scope="col" className="w-[230px] py-3.5 pl-5 pr-4 font-semibold">User</th>
              <th scope="col" className="py-3.5 pr-4 font-semibold">Message</th>
              <th scope="col" className="w-[110px] py-3.5 pr-4 font-semibold">Submitted</th>
              <th scope="col" className="w-[100px] py-3.5 pr-5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tickets.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-[13px] text-text-muted">
                  No {kindLabel.toLowerCase()} here.
                </td>
              </tr>
            )}
            {tickets.map((ticket) => (
              <tr
                key={ticket.id}
                onClick={() => {
                  setSelectedId(ticket.id);
                  setError(null);
                }}
                className={`cursor-pointer border-b border-admin-border align-middle last:border-0 ${
                  ticket.id === selectedId ? "bg-accent/8" : "hover:bg-admin-sidebar/60"
                }`}
              >
                <td className="py-3.5 pl-5 pr-4">
                  <span className="flex items-center gap-2.5">
                    <UserAvatar
                      image={ticket.userImage}
                      name={ticket.userName}
                      initials={getInitials(ticket.userName)}
                      color={colorForId(ticket.userId)}
                      className="size-9 text-[13px]"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-text">
                        {ticket.userName}
                      </span>
                      <span className="block truncate text-[11px] text-text-muted">
                        {ticket.userEmail}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="max-w-0 truncate py-4 pr-4 text-[13px] text-body">
                  {titleOf(ticket.message)}
                </td>
                <td className="py-4 pr-4 text-[13px] text-text-muted">
                  {formatRelativeTime(ticket.createdAt)}
                </td>
                <td className="py-3.5 pr-5" onClick={(event) => event.stopPropagation()}>
                  {ticket.status === "open" ? (
                    <span className="flex justify-end">
                      <button
                        type="button"
                        disabled={isClosing !== null}
                        onClick={() => void closeTicket(ticket.id)}
                        className="rounded-lg border border-accent bg-canvas px-3 py-1.5 text-[11px] font-semibold text-accent hover:bg-accent/10 disabled:opacity-60"
                      >
                        {isClosing === ticket.id ? "Closing…" : "Close"}
                      </button>
                    </span>
                  ) : (
                    <span className="block text-right text-[12px] text-text-muted">Closed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {error && <p className="px-5 py-3 text-[13px] text-admin-danger">{error}</p>}
      </div>

      {selected && (
        <aside className="flex w-full flex-col gap-4 rounded-2xl border border-admin-border bg-admin-surface p-6 xl:w-[400px] xl:shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-text">
                #{selected.id.slice(-8).toUpperCase()}
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                {selected.userName} · {formatRelativeTime(selected.createdAt)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="shrink-0 rounded-lg border border-admin-border bg-admin-sidebar px-3 py-1.5 text-[11px] font-semibold text-text hover:text-accent"
            >
              Close
            </button>
          </div>

          <section>
            <h3 className="text-[15px] font-semibold text-text">{titleOf(selected.message)}</h3>
            <p className="mt-2 whitespace-pre-line text-[13px] leading-[21px] text-text-muted">
              {selected.message}
            </p>
          </section>

          <hr className="border-admin-border" />

          <div className="flex items-center justify-between gap-3">
            <a
              href={respondHref(selected)}
              className="rounded-lg bg-accent px-3.5 py-2 text-[12px] font-semibold text-accent-contrast hover:bg-accent-hover"
            >
              Respond by email
            </a>
            {selected.status === "open" ? (
              <button
                type="button"
                disabled={isClosing !== null}
                onClick={() => void closeTicket(selected.id)}
                className="rounded-lg border border-admin-border px-3.5 py-2 text-[12px] font-semibold text-text hover:bg-admin-sidebar disabled:opacity-60"
              >
                {isClosing === selected.id ? "Closing…" : "Close ticket"}
              </button>
            ) : (
              <span className="rounded-md bg-admin-border px-2 py-1 text-[11px] font-semibold text-text-muted">
                Closed
              </span>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
