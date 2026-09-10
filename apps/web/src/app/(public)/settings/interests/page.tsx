import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { InterestsForm } from "@/components/onboarding/interests-form";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { auth } from "@/server/auth";

export const metadata: Metadata = {
  title: "Interests",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// Settings › Interests — the same story as Settings › Language above it: the
// row pointed at the onboarding step, and the gate bounces a reader who has
// already answered to "/". The chips are the step's own component, which is
// also what keeps them the LIVE taxonomy rather than a list in this file.
export default async function SettingsInterestsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return (
    <SettingsDetail title="Interests">
      <InterestsForm returnTo="/settings" />
    </SettingsDetail>
  );
}
