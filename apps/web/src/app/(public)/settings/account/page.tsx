import type { Metadata } from "next";
import { AccountSettingsPlaceholder } from "@/components/settings/account-settings-placeholder";

export const metadata: Metadata = {
  title: "Account Settings | bookween",
  description: "Manage your bookween account settings.",
};

export default function AccountSettingsRoute() {
  return <AccountSettingsPlaceholder />;
}
