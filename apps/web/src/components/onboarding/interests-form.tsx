"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookIcon } from "@/components/ui/icons";
import { OnboardingDesktopShell } from "./onboarding-desktop-shell";
import { MAX_PROFILE_INTERESTS } from "@/lib/reading-interests";
import { useTaxonomy } from "@/lib/use-taxonomy";

export function InterestsForm() {
  const { categories: topics } = useTaxonomy();
  const router = useRouter();
  // Start empty — a new user picks their OWN interests. Pre-selecting a
  // fixed set (previously Fiction/Poetry/Philosophy/Psychology) put topics
  // the person never chose onto their real profile the moment they hit
  // Continue.
  const [selectedTopics, setSelectedTopics] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/user/profile")
      .then((response) => (response.ok ? (response.json() as Promise<{ interests?: string[] }>) : null))
      .then((profile) => {
        if (!cancelled && profile && profile.interests && profile.interests.length > 0) {
          setSelectedTopics(new Set(profile.interests));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleTopic(topic: string) {
    setSelectedTopics((current) => {
      const next = new Set(current);
      if (next.has(topic)) {
        next.delete(topic);
      } else {
        if (next.size >= MAX_PROFILE_INTERESTS) return current;
        next.add(topic);
      }
      return next;
    });
  }

  async function proceed() {
    setIsSaving(true);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interests: [...selectedTopics] }),
    });
    setIsSaving(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    router.push("/");
  }

  const desktop = (
    <OnboardingDesktopShell
      step={1}
      kicker="YOUR READING STARTS HERE"
      headline="Tell Bookween what deserves your attention."
      body="Your interests help shape what you discover on Bookween. Choose the subjects you genuinely care about, and we'll use them to build a more relevant reading experience from the very beginning."
      bullets={["Discover writing that matches your interests", "Find verified voices worth following", "Build a feed with less noise and more relevance"]}
      footer="Your feed should reflect your curiosity, not compete for your attention."
      title="Choose Your Interests"
      subtitle="Choose the topics you want to read more about."
    >
      <div className="flex flex-wrap gap-2.5" aria-label="Topics of interest">
        {topics.map((option) => {
          const topic = option.slug;
          const isSelected = selectedTopics.has(topic);
          const isDisabled = !isSelected && selectedTopics.size >= MAX_PROFILE_INTERESTS;
          return (
            <button
              key={topic}
              type="button"
              aria-pressed={isSelected}
              disabled={isDisabled}
              onClick={() => toggleTopic(topic)}
              className={`rounded-[20px] border px-5 py-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40 ${
                isSelected
                  ? "border-accent bg-accent text-text"
                  : "border-text/[0.12] bg-[#0e1424] text-text hover:border-text-muted/60"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-text-muted">{selectedTopics.size}/{MAX_PROFILE_INTERESTS} selected</p>
      <button
        type="button"
        disabled={isSaving || selectedTopics.size === 0}
        onClick={proceed}
        className="btn-primary flex h-12 w-full items-center justify-center rounded-3xl text-[15px] font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSaving ? "Saving…" : "Pick & Proceed"}
      </button>
    </OnboardingDesktopShell>
  );

  return (
    <>
    {desktop}
    <main className="flex min-h-screen items-center justify-center bg-[#050912] px-0 text-text sm:px-6 md:hidden">
      <section className="relative flex min-h-screen w-full max-w-[375px] items-center overflow-hidden rounded-[32px] bg-canvas px-6 py-10 sm:min-h-[812px] sm:shadow-card">
        <BookIcon
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 -right-11 h-36 w-48 text-accent/[0.05]"
          strokeWidth={1.25}
        />

        <div className="relative z-10 w-full">
          <h1 className="text-[24px] font-bold leading-7 text-text">What are you interested in?</h1>
          <p className="mt-3 text-sm leading-5 text-text-muted">
            Choose topics you enjoy reading and writing about. You can change these later.
          </p>
          <p className="mt-2 text-xs leading-4 text-text-muted">
            {selectedTopics.size}/{MAX_PROFILE_INTERESTS} selected
          </p>

          <div className="mt-7 flex flex-wrap gap-2" aria-label="Topics of interest">
            {topics.map((option) => {
              const topic = option.slug;
              const isSelected = selectedTopics.has(topic);
              const isDisabled = !isSelected && selectedTopics.size >= MAX_PROFILE_INTERESTS;
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isDisabled}
                  className={`h-[38px] rounded-pill border px-[15px] text-[13px] font-medium leading-4 transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40 ${
                    isSelected
                      ? "border-accent bg-accent text-accent-contrast"
                      : "border-border bg-surface text-body hover:border-text-muted/60 hover:bg-surface-hover"
                  }`}
                  onClick={() => toggleTopic(topic)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isSaving}
            className="btn-primary mt-7 flex h-12 w-full items-center justify-center rounded-control text-sm font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
            onClick={proceed}
          >
            {isSaving ? "Saving…" : "Pick & Proceed"}
          </button>
        </div>
      </section>
    </main>
    </>
  );
}
