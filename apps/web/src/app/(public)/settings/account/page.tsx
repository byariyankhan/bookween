import type { Metadata } from "next";
import { AccountSettingsForm } from "@/components/settings/account-settings-form";

export const metadata: Metadata = {
  title: "Account Settings | bookween",
  description: "Manage your bookween account settings.",
};

export default function AccountSettingsRoute() {
  return <AccountSettingsForm />;
}
