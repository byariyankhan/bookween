import type { Metadata } from "next";
import { SeriesForm } from "@/components/series/series-form";
import { ScreenShell } from "@/components/ui/screen-shell";
import { getAddableArticles } from "@/server/series";
import { requireWriterPage } from "@/server/writer-gate";

export const metadata: Metadata = {
  title: "Create Series",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 06.16 Create Series.
export default async function CreateSeriesPage() {
  const { session } = await requireWriterPage();

  const addable = await getAddableArticles(session.user.id, null);

  return (
    <ScreenShell
      title="Create Series"
      subtitle="Create a collection readers can follow in order."
      fallbackHref="/series"
    >
      <SeriesForm mode={{ kind: "create", addable }} />
    </ScreenShell>
  );
}
