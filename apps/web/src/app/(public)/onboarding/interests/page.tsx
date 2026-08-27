import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { InterestsForm } from "@/components/onboarding/interests-form";
import { auth } from "@/server/auth";

export const metadata: Metadata = {
  title: "Choose your interests",
  description: "Choose topics to personalize your Bookween reading experience.",
};

// There is nobody to ask when nobody is signed in. proxy.ts only redirects
// signed-in readers into onboarding, so without this a logged-out visitor
// would reach the form and find out it cannot save only after answering.
export default async function OnboardingInterestsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return <InterestsForm />;
}
