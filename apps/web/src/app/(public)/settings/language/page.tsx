import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LanguageForm } from "@/components/onboarding/language-form";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { auth } from "@/server/auth";

export const metadata: Metadata = {
  title: "Language",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// Settings › Language.
//
// The row used to link straight at `/onboarding/language`, and `proxy.ts`
// answers that with a redirect to "/" once all three onboarding answers
// exist — "the steps are done, so they are no longer a place to be". So the
// row dumped the reader on the home page instead of opening the picker
// (founder, 2026-09-10). The gate is right; the row was pointed at the
// wrong door.
//
// The picker itself is the onboarding step's own component with a
// `returnTo`. Two copies of a language list is how a seventeenth language
// ends up in one of them.
export default async function SettingsLanguagePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return (
    <SettingsDetail title="Language">
      <LanguageForm returnTo="/settings" />
    </SettingsDetail>
  );
}
