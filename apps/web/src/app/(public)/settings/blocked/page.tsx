import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BlockedUsersList } from "@/components/settings/blocked-users-list";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { auth } from "@/server/auth";
import { getBlockedUsers } from "@/server/blocks";

export const metadata: Metadata = {
  title: "Blocked Users",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 11.09 Blocked Users (653:127). Real rows from the real `userBlock`
// table — this used to be the one settings row the frames drew that had
// nothing behind it, back when blocking did not exist.
export default async function BlockedUsersPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const blocked = await getBlockedUsers(session.user.id);

  return (
    <SettingsDetail title="Blocked Users">
      <BlockedUsersList initial={blocked} />
    </SettingsDetail>
  );
}
