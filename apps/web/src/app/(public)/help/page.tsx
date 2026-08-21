import type { Metadata } from "next";
import { HelpPage } from "@/components/help/help-page";

export const metadata: Metadata = {
  title: "Help & Support | bookween",
  description: "Get help with your bookween account.",
};

export default function HelpRoute() {
  return <HelpPage />;
}
