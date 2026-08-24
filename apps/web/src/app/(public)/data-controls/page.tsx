import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: { absolute: "Your Data & Controls | Bookween" },
  description: "Learn about the settings and choices that shape your Bookween account and reading experience.",
  alternates: { canonical: "/data-controls" },
};

export default function DataControlsPage() {
  return <LegalPage policyKey="dataControls" />;
}
