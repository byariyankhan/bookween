import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: { absolute: "Terms of Service | Bookween" },
  description: "Read the terms governing accounts, publishing, verification, content and use of Bookween.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalPage policyKey="terms" />;
}
