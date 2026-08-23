import type { Metadata } from "next";
import { LocationForm } from "@/components/onboarding/location-form";

export const metadata: Metadata = {
  title: "Choose your location",
  description: "Choose your Bookween location preferences.",
};

export default function OnboardingLocationPage() {
  return <LocationForm />;
}
