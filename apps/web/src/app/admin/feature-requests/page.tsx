import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TicketQueuePage } from "@/components/admin/ticket-queue-page";
import { requireAdminPage } from "@/server/admin-auth";

export const metadata: Metadata = { title: "Feature Requests", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// Feature requests from /help — Figma 390:574 "06 — Feature Requests".
// Same supportTicket table as Problem Reports, split by type per the
// design's two nav entries; TicketQueuePage owns the shared layout.
export default async function AdminFeatureRequestsPage({
  searchParams,
}: PageProps<"/admin/feature-requests">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  return (
    <TicketQueuePage
      type="feature"
      title="Feature Requests"
      kindLabel="Feature requests"
      basePath="/admin/feature-requests"
      statusParam={getParam(params.status)}
      pageParam={getParam(params.page)}
    />
  );
}
