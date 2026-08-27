import type { Metadata } from "next";
import { MembersRoute } from "@/components/monetization/members-route";

export const metadata: Metadata = {
  title: "Memberships | bookween",
  description: "See who supports your writing.",
};

export default function MembershipsPage() {
  return <MembersRoute />;
}
