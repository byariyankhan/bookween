// The three answers a reader has to give before the site can do its job.
//
// The founder's reason is the whole feed: interests, language and place are
// what content is suggested from, so an account without them is one we
// cannot serve well. They were optional until 2026-08-27, and the screens
// even pre-selected answers nobody chose — which is worse than no answer,
// because it looks like one.
export const ONBOARDING_STEPS = [
  { key: "interests", path: "/onboarding/interests" },
  { key: "language", path: "/onboarding/language" },
  { key: "location", path: "/onboarding/location" },
] as const;

export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number]["key"];

export const ONBOARDING_PATHS: readonly string[] = ONBOARDING_STEPS.map((step) => step.path);

export type OnboardingAnswers = {
  interests: readonly string[] | null;
  languages: readonly string[] | null;
  countryCode: string | null;
  regionCode: string | null;
};

// Derived from the answers themselves rather than stored as a "finished"
// flag. A flag can disagree with the data — set once and then the interests
// are cleared in Settings, and the gate waves through an account that has
// none. This cannot: the question is always "is anything still missing".
export function firstMissingStep(answers: OnboardingAnswers): OnboardingStepKey | null {
  if (!answers.interests || answers.interests.length === 0) return "interests";
  if (!answers.languages || answers.languages.length === 0) return "language";
  if (!answers.countryCode || !answers.regionCode) return "location";
  return null;
}

export function stepPath(step: OnboardingStepKey): string {
  return ONBOARDING_STEPS.find((entry) => entry.key === step)!.path;
}
