import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: { absolute: "Privacy Policy | Bookween" },
  description: "Learn how Bookween handles account, activity, verification and privacy information.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <LegalPage policyKey="privacy" />;
}
