import type { Metadata } from "next";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";

export const metadata: Metadata = {
  title: "Settings | bookween",
  description: "Manage your bookween profile and account settings.",
};

export default function SettingsRoute() {
  return <ProfileSettingsForm />;
}
