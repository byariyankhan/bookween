"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FilterPill } from "@/components/ui/filter-pill";
import { LANGUAGES } from "@/lib/languages";
import { ALL_LANGUAGES, type VisitorLanguages } from "@/lib/visitor-language";

// What a signed-out visitor sees above the feed: which languages it is
// composed in, where that came from, and a one-tap way to correct it.
//
// The bar exists because every signal behind the guess can be wrong. A
// Bengali reader in the Gulf geolocates to Arabic; an Android phone in
// Dhaka reports en-US; a shared laptop carries someone else's history. None
// of that is fixable by a better guess — only by asking. So the guess is
// stated out loud rather than applied quietly, and correcting it is one tap
// with no account, no dialog and no settings page.
//
// Only the languages something has actually been published in are offered.
// A chooser listing sixteen languages, thirteen of which return an empty
// feed, is a worse answer than no chooser.
export function VisitorLanguageBar({
  languages,
  published,
}: {
  languages: VisitorLanguages | null;
  published: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // The selection the visitor is looking at. Seeded from the server's
  // answer so a guess shows as the current state, then owned here so a tap
  // lights up immediately instead of after the round trip.
  const [selected, setSelected] = useState<string[]>(() =>
    languages && languages.source !== "all" ? [...languages.primary] : [],
  );
  const showingAll = selected.length === 0;

  const labelFor = (id: string) => LANGUAGES.find((language) => language.id === id)?.label ?? id;

  function save(next: string[]) {
    setSelected(next);
    startTransition(async () => {
      await fetch("/api/feed/language", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languages: next.length > 0 ? next : ALL_LANGUAGES }),
      }).catch(() => {});
      // The feed is server-rendered from the cookie the call above just set,
      // so the new mix arrives by re-rendering the route, not by refetching
      // here. One source of truth for what the feed is.
      router.refresh();
    });
  }

  // Deselecting the last language means "stop narrowing", not "show me
  // nothing" — the same state as the All chip, reached the other way.
  const toggle = (id: string) =>
    save(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);

  return (
    <div className="mb-4 flex flex-col gap-2.5 rounded-card border border-border bg-card/40 px-4 py-3">
      <p className="text-[13px] text-text-muted">
        {showingAll
          ? "Showing articles in every language."
          : `Showing articles in ${selected.map(labelFor).join(" and ")} first, plus some in other languages.`}
        {languages && languages.source !== "chosen" && languages.source !== "all" && !pending && (
          <span> This is a guess — pick your own below.</span>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
        {published.map((id) => (
          <FilterPill key={id} isActive={selected.includes(id)} onClick={() => toggle(id)}>
            {labelFor(id)}
          </FilterPill>
        ))}
        <FilterPill isActive={showingAll} onClick={() => save([])}>
          All languages
        </FilterPill>
      </div>
    </div>
  );
}
