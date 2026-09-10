import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DevicesList } from "@/components/settings/devices-list";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { auth } from "@/server/auth";

export const metadata: Metadata = {
  title: "Your devices",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// Where your messages can be read.
//
// The last piece of the per-device encryption work (0075): the routes to list
// and revoke a device have existed since that migration, and
// multi-device-encryption.md recorded that the screen did not. The app built
// it first; this is the same screen on the site, with the same two sentences,
// because what a reader is told about a security property must not depend on
// which client they happen to be holding.
export default async function DevicesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return (
    <SettingsDetail title="Your devices">
      <DevicesList userId={session.user.id} />
    </SettingsDetail>
  );
}
