import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SeriesForm } from "@/components/series/series-form";
import { SeriesShell } from "@/components/series/series-shell";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getAddableArticles } from "@/server/series";

export const metadata: Metadata = {
  title: "Create Series",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 06.16 Create Series.
export default async function CreateSeriesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const profile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!profile?.verifiedCategory) {
    redirect("/verify-author");
  }

  const addable = await getAddableArticles(session.user.id, null);

  return (
    <SeriesShell
      title="Create Series"
      subtitle="Create a collection readers can follow in order."
      fallbackHref="/series"
    >
      <SeriesForm mode={{ kind: "create", addable }} />
    </SeriesShell>
  );
}
