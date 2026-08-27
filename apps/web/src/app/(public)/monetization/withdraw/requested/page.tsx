import type { Metadata } from "next";
import { WithdrawRequestedScreen } from "@/components/monetization/monetization-screens";

export const metadata: Metadata = {
  title: "Withdrawal requested | bookween",
  description: "Your withdrawal request has been recorded.",
};

// 09.06 Withdrawal Submitted. This one used to skip the publisher gate
// while its four siblings applied it — a reader who typed the URL got an
// empty receipt for a withdrawal they could never have made. Gated now,
// like the rest of the section.
export default function WithdrawalRequestedPage() {
  return <WithdrawRequestedScreen />;
}
