import type { Metadata } from "next";
import { LanguageForm } from "@/components/onboarding/language-form";

export const metadata: Metadata = {
  title: "Choose your language",
  description: "Choose languages for your Bookween reading experience.",
};

export default function OnboardingLanguagePage() {
  return <LanguageForm />;
}
