import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NotificationSettingsForm } from "@/components/settings/notification-settings-form";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { auth } from "@/server/auth";

export const metadata: Metadata = {
  title: "Notifications",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 11.08 Notification Settings (662:97).
export default async function NotificationSettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return (
    <SettingsDetail title="Notifications">
      <NotificationSettingsForm />
    </SettingsDetail>
  );
}
