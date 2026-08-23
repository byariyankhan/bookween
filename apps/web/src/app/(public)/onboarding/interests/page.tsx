import type { Metadata } from "next";
import { InterestsForm } from "@/components/onboarding/interests-form";

export const metadata: Metadata = {
  title: "Choose your interests",
  description: "Choose topics to personalize your Bookween reading experience.",
};

export default function OnboardingInterestsPage() {
  return <InterestsForm />;
}
