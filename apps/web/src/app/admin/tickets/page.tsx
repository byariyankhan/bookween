import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TicketQueuePage } from "@/components/admin/ticket-queue-page";
import { requireAdminPage } from "@/server/admin-auth";

export const metadata: Metadata = { title: "Problem Reports", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// Problem reports from /help — redesigned to Figma 390:397 "05 — Problem
// Reports". Feature requests moved to their own screen
// (/admin/feature-requests, frame 06); both share TicketQueuePage.
export default async function AdminTicketsPage({ searchParams }: PageProps<"/admin/tickets">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  return (
    <TicketQueuePage
      type="problem"
      title="Problem Reports"
      kindLabel="Problem reports"
      basePath="/admin/tickets"
      statusParam={getParam(params.status)}
      pageParam={getParam(params.page)}
    />
  );
}
