"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookIcon } from "@/components/ui/icons";

const topics = [
  "Fiction",
  "Non-Fiction",
  "Poetry",
  "Science Fiction",
  "Fantasy",
  "Mystery",
  "Thriller",
  "Romance",
  "Horror",
  "Biography",
  "History",
  "Philosophy",
  "Psychology",
  "Science",
  "Technology",
  "Travel",
  "Food & Culture",
  "Self-Help",
  "Business",
  "Politics",
  "Art & Design",
  "Music",
  "Film & TV",
  "Health & Wellness",
  "Environment",
  "Education",
  "Spirituality",
  "Sports",
  "Humor",
  "True Crime",
] as const;

const defaultTopics = new Set(["Fiction", "Poetry", "Philosophy", "Psychology"]);

export function InterestsForm() {
  const router = useRouter();
  const [selectedTopics, setSelectedTopics] = useState<Set<string>>(defaultTopics);

  function toggleTopic(topic: string) {
    setSelectedTopics((current) => {
      const next = new Set(current);
      if (next.has(topic)) {
        next.delete(topic);
      } else {
        next.add(topic);
      }
      return next;
    });
  }

  function proceed() {
    window.localStorage.setItem(
      "bookween-onboarding-interests",
      JSON.stringify([...selectedTopics]),
    );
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

          <div className="mt-7 flex flex-wrap gap-2" aria-label="Topics of interest">
            {topics.map((topic) => {
              const isSelected = selectedTopics.has(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={isSelected}
                  className={`h-[38px] rounded-pill border px-[15px] text-[13px] font-medium leading-4 transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                    isSelected
                      ? "border-accent bg-accent text-accent-contrast"
                      : "border-border bg-surface text-body hover:border-text-muted/60 hover:bg-surface-hover"
                  }`}
                  onClick={() => toggleTopic(topic)}
                >
                  {topic}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn-primary mt-7 flex h-12 w-full items-center justify-center rounded-control text-sm font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent"
            onClick={proceed}
          >
            Pick &amp; Proceed
          </button>
        </div>
      </section>
    </main>
  );
}
