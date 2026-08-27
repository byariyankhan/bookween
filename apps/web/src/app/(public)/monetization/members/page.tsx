import type { Metadata } from "next";
import { MembersScreen } from "@/components/monetization/monetization-screens";

export const metadata: Metadata = {
  title: "Memberships | bookween",
  description: "See who supports your writing.",
};

// 08.06 Members List — Writer. The screen belongs to Memberships; the gate
// in front of it belongs to Monetization, because "is this a verified
// publisher" is the same question every earning screen asks.
export default function MembershipsPage() {
  return <MembersScreen />;
}
