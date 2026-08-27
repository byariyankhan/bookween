"use client";

import { MembersList } from "@/components/memberships/members-list";
import { BookweenRewards } from "./bookween-rewards";
import { PublisherOnly } from "./publisher-only";
import { WithdrawalRequest } from "./withdrawal-request";
import { WithdrawalRequested } from "./withdrawal-requested";

// The client entry for each 09 route. They exist because a page is a server
// component and `PublisherOnly` takes a render function — a function cannot
// be passed across that boundary, so something on the client has to call it.
//
// One file rather than the four one-purpose `*-route.tsx` files this
// replaced: each entry is now three lines with no gate logic of its own,
// and the gate itself is defined once in publisher-only.tsx.

export function MembersScreen() {
  return <PublisherOnly render={() => <MembersList />} />;
}

export function RewardsScreen() {
  return (
    <PublisherOnly render={(data) => <BookweenRewards joined={data.access.joinedRewards} />} />
  );
}

export function WithdrawScreen() {
  return <PublisherOnly render={(data) => <WithdrawalRequest data={data} />} />;
}

export function WithdrawRequestedScreen() {
  return (
    <PublisherOnly
      render={(data) => <WithdrawalRequested payoutWindowLabel={data.payoutWindowLabel ?? ""} />}
    />
  );
}
