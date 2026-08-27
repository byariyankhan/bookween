"use client";

import { useState } from "react";
import { EarningsDashboard } from "./earnings-dashboard";
import { MonetizationIntro } from "./monetization-intro";
import { PublisherOnly } from "./publisher-only";
import { formatUsdCents } from "@/lib/earnings";

// Which monetization screen a verified publisher gets — the one-time
// introduction (09.01) or the dashboard (09.03). Whether they may see
// either at all is `PublisherOnly`'s question, asked once for every screen
// in this section.
//
// The decision is the server's — access, and whether the introduction has
// been seen — so a writer cannot skip the introduction by guessing a URL,
// and a reader cannot see a balance by loading a page directly.
export function MonetizationRouter() {
  // Set when the writer finishes the introduction, so the dashboard appears
  // on the tap rather than on the next load. The server has the durable
  // answer (profile.monetizationIntroSeenAt); this only covers the gap
  // until the next fetch reads it back.
  const [introJustSeen, setIntroJustSeen] = useState(false);

  return (
    <PublisherOnly
      render={(data) =>
        !data.access.hasSeenIntro && !introJustSeen ? (
          <MonetizationIntro
            minWithdrawalLabel={formatUsdCents(data.minWithdrawalUsdCents ?? 0)}
            payoutWindowLabel={data.payoutWindowLabel ?? ""}
            onContinue={() => setIntroJustSeen(true)}
          />
        ) : (
          <EarningsDashboard data={data} />
        )
      }
    />
  );
}
