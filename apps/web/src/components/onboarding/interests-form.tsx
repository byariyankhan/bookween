"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookIcon } from "@/components/ui/icons";
import { MAX_PROFILE_INTERESTS, READING_INTEREST_OPTIONS as topics } from "@/lib/reading-interests";

export function InterestsForm() {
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

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#050912] px-0 text-text sm:px-6">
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
  );
}
