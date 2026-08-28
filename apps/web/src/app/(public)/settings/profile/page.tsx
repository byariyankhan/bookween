import type { Metadata } from "next";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";

export const metadata: Metadata = {
  title: "Edit Profile | bookween",
  description: "Update your Bookween profile.",
};

export default function EditProfileSettingsRoute() {
  return (
    <SettingsDetail title="Edit Profile">
      <ProfileSettingsForm />
    </SettingsDetail>
  );
}
