import type { Metadata } from "next";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";

export const metadata: Metadata = {
  title: "Edit Profile | bookween",
  description: "Update your Bookween profile.",
};

export default function EditProfileSettingsRoute() {
  return <ProfileSettingsForm />;
}
