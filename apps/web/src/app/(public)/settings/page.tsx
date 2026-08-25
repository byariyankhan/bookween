import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings | bookween",
  description: "Manage your bookween profile and account settings.",
};

// The settings hub (both breakpoints) is rendered by SettingsShell in the
// route layout — this page contributes no content of its own. Editing
// lives at /settings/profile and /settings/account.
export default function SettingsRoute() {
  return null;
}
