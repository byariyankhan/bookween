import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: { absolute: "Security | Bookween" },
  description: "Learn how Bookween approaches account safety, verification evidence and security reporting.",
  alternates: { canonical: "/security" },
};

export default function SecurityPage() {
  return <LegalPage policyKey="security" />;
}
