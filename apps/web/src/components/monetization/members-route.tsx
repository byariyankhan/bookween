"use client";

import { MembershipsMembers } from "./memberships-members";
import { NonPublisherGate } from "./non-publisher-gate";
import { useEarnings } from "./use-earnings";

export function MembersRoute() {
  const { data, isLoading } = useEarnings();
  if (isLoading || !data) {
    return <main className="mobile-page-no-nav-offset min-h-screen bg-canvas" />;
  }
  if (!data.access.isVerifiedPublisher) return <NonPublisherGate />;
  return <MembershipsMembers />;
}
