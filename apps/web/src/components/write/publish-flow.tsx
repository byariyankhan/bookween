"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeftIcon, CheckIcon } from "@/components/ui/icons";
import { LANGUAGES } from "@/lib/languages";
import { MAX_COVER_ALT_LENGTH, publishIssues, type PublishIssue } from "@/lib/publish-validation";
import { useTaxonomy } from "@/lib/use-taxonomy";
import type { SeriesOption } from "@/server/series";

export type PublishDraft = {
  title: string;
  primaryCategory: string | null;
  topicTags: string[];
  language: string | null;
  seriesId: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  visibility: "public" | "members";
  isPublished: boolean;
};

// 06.03 makes publishing a place you go, not a dialog that appears. The
// editor is for writing; everything that decides how the article is FILED
// — visibility, category, topics, language, series, the cover's alt text —
// lives here, one decision per screen, with the Preview and the
// confirmation at the end of the same road.
//
// One component, steps driven by `?step=` rather than nine near-identical
// route files: every screen is the same shell (back, title, body, action)
// over the same draft state, and putting the step in the URL is what makes
// the phone's back gesture walk the flow backwards instead of leaving it.
type Step =
  | "settings"
  | "visibility"
  | "category"
  | "topics"
  | "language"
  | "series"
  | "cover"
  | "confirm"
  | "issues"
  | "done";

const STEP_TITLES: Record<Step, string> = {
  settings: "Publish Settings",
  visibility: "Visibility & Access",
  category: "Category",
  topics: "Topics",
  language: "Article Language",
  series: "Series",
  cover: "Cover & Alt Text",
  confirm: "Ready to Publish",
  issues: "Publish Issues",
  done: "Published",
};

export function PublishFlow({
  postId,
  initial,
  seriesOptions,
  canPublishMembersOnly,
  articleUrlBase,
}: {
  postId: string;
  initial: PublishDraft;
  seriesOptions: SeriesOption[];
  canPublishMembersOnly: boolean;
  // Where the published article will live, so Success can show the real
  // URL rather than a shape that looks like one.
  articleUrlBase: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const step = (params.get("step") as Step | null) ?? "settings";
  const taxonomy = useTaxonomy();

  const [draft, setDraft] = useState(initial);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverIssues, setServerIssues] = useState<PublishIssue[] | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);

  const issues = serverIssues ?? publishIssues(draft);

  const categoryLabel =
    taxonomy.categories.find((category) => category.slug === draft.primaryCategory)?.label ?? null;
  const topicLabels = useMemo(
    () =>
      draft.topicTags
        .map((slug) => taxonomy.topics.find((topic) => topic.slug === slug)?.label ?? slug)
        .join(" · "),
    [draft.topicTags, taxonomy.topics],
  );
  const languageLabel = LANGUAGES.find((entry) => entry.id === draft.language)?.label ?? null;
  const seriesTitle = seriesOptions.find((series) => series.id === draft.seriesId)?.title ?? null;

  function goTo(next: Step) {
    router.push(next === "settings" ? `/write/${postId}/publish` : `/write/${postId}/publish?step=${next}`);
  }

  // Every step saves through the same draft endpoint the editor autosaves
  // to — there is no second write path for the same fields, so a value set
  // here and a value set in the editor cannot mean different things.
  async function save(patch: Partial<PublishDraft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    setServerIssues(null);
    setIsSaving(true);
    await fetch(`/api/articles/${postId}/draft`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryTags: next.primaryCategory ? [next.primaryCategory] : [],
        topicTags: next.topicTags,
        language: next.language,
        seriesId: next.seriesId,
        coverImageUrl: next.coverImageUrl,
        coverImageAlt: next.coverImageAlt,
        visibility: next.visibility,
      }),
    });
    setIsSaving(false);
  }

  async function publish() {
    if (isPublishing) return;
    setIsPublishing(true);
    setServerError(null);
    const response = await fetch(`/api/articles/${postId}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility: draft.visibility }),
    });
    setIsPublishing(false);

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        issues?: PublishIssue[];
      };
      // A refusal the writer can act on goes to the issues screen; anything
      // else is the server having a bad moment, and 06.12 is explicit that
      // the draft is still saved either way.
      if (body.issues?.length) {
        setServerIssues(body.issues);
        goTo("issues");
        return;
      }
      setServerError(body.error ?? "Couldn't publish right now.");
      goTo("issues");
      return;
    }

    const body = (await response.json().catch(() => ({}))) as { slug?: string };
    setPublishedSlug(body.slug ?? null);
    goTo("done");
  }

  return (
    <main className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-16">
      <header className="sticky top-0 z-[100] flex h-14 items-center gap-3 border-b border-border bg-canvas px-4">
        <button
          type="button"
          aria-label="Back"
          onClick={() => (step === "settings" ? router.push(`/write/${postId}`) : goTo("settings"))}
          className="tap-target flex size-8 items-center justify-center rounded-pill text-text-muted focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <h1 className="text-[17px] font-bold text-text">{STEP_TITLES[step]}</h1>
        {isSaving && <span className="ml-auto text-xs text-text-muted">Saving…</span>}
      </header>

      <div className="mx-auto w-full max-w-[520px] px-4 pt-5 md:max-w-[560px] md:pt-8">
        {step === "settings" && (
          <>
            <p className="text-[13px] text-text-muted">
              Review how this article will appear before publishing.
            </p>
            <div className="mt-6 space-y-3">
              <SettingRow
                label="Visibility"
                value={draft.visibility === "members" ? "Members only" : "Public"}
                highlight
                onClick={() => goTo("visibility")}
              />
              <SettingRow
                label="Category"
                value={categoryLabel}
                placeholder="Not chosen"
                onClick={() => goTo("category")}
              />
              <SettingRow
                label="Topics"
                value={topicLabels || null}
                placeholder="None chosen"
                onClick={() => goTo("topics")}
              />
              <SettingRow
                label="Language"
                value={languageLabel}
                placeholder="Not chosen"
                onClick={() => goTo("language")}
              />
              <SettingRow
                label="Series"
                value={seriesTitle}
                placeholder="Not in a series"
                onClick={() => goTo("series")}
              />
              <SettingRow
                label="Cover & alt text"
                value={
                  !draft.coverImageUrl
                    ? "No cover image"
                    : draft.coverImageAlt?.trim()
                      ? "Ready"
                      : "Alt text missing"
                }
                onClick={() => goTo("cover")}
              />
            </div>

            {issues.length > 0 && (
              <button
                type="button"
                onClick={() => goTo("issues")}
                className="mt-4 flex w-full items-center gap-2 rounded-card border border-error/40 bg-error/10 px-4 py-3 text-left text-[13px] font-semibold text-error"
              >
                {issues.length} {issues.length === 1 ? "item" : "items"} still to fix before publishing
              </button>
            )}

            <PrimaryButton onClick={() => router.push(`/write/${postId}/preview`)}>
              Preview Article
            </PrimaryButton>
            <SecondaryButton onClick={() => goTo(issues.length > 0 ? "issues" : "confirm")}>
              Continue to Publish
            </SecondaryButton>
          </>
        )}

        {step === "visibility" && (
          <>
            <p className="text-[13px] leading-[1.5] text-text-muted">
              Who can read this article once it is published.
            </p>
            <div className="mt-6 space-y-3">
              <ChoiceCard
                selected={draft.visibility === "public"}
                title="Public"
                copy="Anyone can read it. It can appear in feeds, search and your writer profile."
                onSelect={() => void save({ visibility: "public" })}
              />
              <ChoiceCard
                selected={draft.visibility === "members"}
                title="Members only"
                copy={
                  canPublishMembersOnly
                    ? "Only readers with an active membership to you can read the full article. Everyone else sees the opening and the price."
                    : "Set a monthly membership price on your profile first — without one, nobody could join to unlock this."
                }
                disabled={!canPublishMembersOnly}
                onSelect={() => void save({ visibility: "members" })}
              />
            </div>
            <div className="mt-5 rounded-card border border-border bg-card p-4">
              <p className="text-[13px] font-semibold text-text">Visibility is not permanent</p>
              <p className="mt-1.5 text-xs leading-[1.5] text-text-muted">
                You can change it later from this screen. The article keeps its URL and its
                publication date either way.
              </p>
            </div>
            <PrimaryButton onClick={() => goTo("settings")}>Save Visibility</PrimaryButton>
          </>
        )}

        {step === "category" && (
          <>
            <p className="text-[13px] text-text-muted">
              One category. It decides where the article sits on the site.
            </p>
            <div className="mt-5 space-y-2">
              {taxonomy.categories.map((category) => (
                <OptionRow
                  key={category.slug}
                  selected={draft.primaryCategory === category.slug}
                  label={category.label}
                  onSelect={() =>
                    // Changing the category drops topics that belong to the
                    // old one — the server enforces the same rule on save,
                    // so keeping them here would only show the writer a
                    // selection that is about to be discarded.
                    void save({ primaryCategory: category.slug, topicTags: [] })
                  }
                />
              ))}
            </div>
            <PrimaryButton onClick={() => goTo("settings")}>Save Category</PrimaryButton>
          </>
        )}

        {step === "topics" && (
          <>
            <p className="text-[13px] text-text-muted">
              Topics help readers discover the article. Choose at least one.
            </p>
            {!draft.primaryCategory ? (
              <p className="mt-6 rounded-card border border-border bg-card p-4 text-[13px] text-text-muted">
                Choose a category first — topics belong to one.
              </p>
            ) : (
              <div className="mt-5 flex flex-wrap gap-2">
                {taxonomy.topics
                  .filter((topic) => topic.primary === draft.primaryCategory)
                  .map((topic) => {
                    const selected = draft.topicTags.includes(topic.slug);
                    return (
                      <button
                        key={topic.slug}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          void save({
                            topicTags: selected
                              ? draft.topicTags.filter((slug) => slug !== topic.slug)
                              : [...draft.topicTags, topic.slug],
                          })
                        }
                        className={`rounded-pill border px-3.5 py-1.5 text-[13px] transition-colors ${
                          selected
                            ? "border-accent bg-accent/15 font-semibold text-text"
                            : "border-border font-medium text-text-muted hover:text-text"
                        }`}
                      >
                        {topic.label}
                      </button>
                    );
                  })}
              </div>
            )}
            <PrimaryButton onClick={() => goTo("settings")}>Save Topics</PrimaryButton>
          </>
        )}

        {step === "language" && (
          <>
            <p className="text-[13px] text-text-muted">
              The language the article is written in. Readers only see articles in the languages
              they read.
            </p>
            <div className="mt-5 space-y-2">
              {LANGUAGES.map((language) => (
                <OptionRow
                  key={language.id}
                  selected={draft.language === language.id}
                  label={language.label}
                  onSelect={() => void save({ language: language.id })}
                />
              ))}
            </div>
            <PrimaryButton onClick={() => goTo("settings")}>Save Language</PrimaryButton>
          </>
        )}

        {step === "series" && (
          <>
            <p className="text-[13px] text-text-muted">
              Optional. A series reads in publish order, like a playlist.
            </p>
            <div className="mt-5 space-y-2">
              <OptionRow
                selected={draft.seriesId === null}
                label="No series"
                onSelect={() => void save({ seriesId: null })}
              />
              {seriesOptions.map((series) => (
                <OptionRow
                  key={series.id}
                  selected={draft.seriesId === series.id}
                  label={series.title}
                  onSelect={() => void save({ seriesId: series.id })}
                />
              ))}
            </div>
            {seriesOptions.length === 0 && (
              <p className="mt-4 text-xs text-text-muted">
                You have no series yet. Create one from the editor&apos;s Series field.
              </p>
            )}
            <PrimaryButton onClick={() => goTo("settings")}>Save Series</PrimaryButton>
          </>
        )}

        {step === "cover" && (
          <>
            <p className="text-[13px] text-text-muted">
              Alt text is what a reader who cannot see the picture is told instead.
            </p>
            {draft.coverImageUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL */}
                <img
                  src={draft.coverImageUrl}
                  alt={draft.coverImageAlt ?? ""}
                  className="mt-5 aspect-video w-full rounded-card object-cover"
                />
                <label className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.04em] text-text-muted">
                  Alt text
                </label>
                <textarea
                  value={draft.coverImageAlt ?? ""}
                  onChange={(event) => setDraft({ ...draft, coverImageAlt: event.target.value })}
                  onBlur={() => void save({ coverImageAlt: draft.coverImageAlt })}
                  maxLength={MAX_COVER_ALT_LENGTH}
                  placeholder="Describe what the picture shows…"
                  className="mt-2 h-[90px] w-full resize-none rounded-control border border-border bg-canvas p-3 text-[13px] leading-[18px] text-text outline-none placeholder:text-text-muted focus:border-accent"
                />
                <p className="mt-1.5 text-xs text-text-muted">
                  {(draft.coverImageAlt ?? "").length}/{MAX_COVER_ALT_LENGTH}
                </p>
              </>
            ) : (
              <p className="mt-6 rounded-card border border-border bg-card p-4 text-[13px] text-text-muted">
                This article has no cover image. Add one from the editor if you want it to carry a
                picture into the feed.
              </p>
            )}
            <PrimaryButton onClick={() => goTo("settings")}>Save Cover</PrimaryButton>
          </>
        )}

        {step === "confirm" && (
          <>
            <div className="rounded-card border border-border bg-card p-4">
              <h2 className="text-[17px] font-bold leading-tight text-text">{draft.title}</h2>
              <dl className="mt-4 space-y-3">
                <SummaryRow label="Visibility" value={draft.visibility === "members" ? "Members only" : "Public"} />
                <SummaryRow label="Category" value={categoryLabel ?? "—"} />
                <SummaryRow label="Topics" value={topicLabels || "—"} />
                <SummaryRow label="Language" value={languageLabel ?? "—"} />
                <SummaryRow label="Series" value={seriesTitle ?? "—"} />
              </dl>
            </div>
            <div className="mt-5 rounded-card border border-accent bg-accent/10 p-4">
              <p className="text-[13px] font-semibold text-text">
                {draft.isPublished ? "This article is already live" : "Publishing is a permanent public action"}
              </p>
              <p className="mt-1.5 text-xs leading-[1.5] text-text-muted">
                {draft.isPublished
                  ? "Updating keeps its URL, its publication date and its engagement history."
                  : "You can edit the article later, but publication date and engagement history remain attached to it."}
              </p>
            </div>
            <PrimaryButton onClick={() => void publish()} disabled={isPublishing}>
              {isPublishing ? "Publishing…" : draft.isPublished ? "Update Article" : "Publish Article"}
            </PrimaryButton>
            <SecondaryButton onClick={() => router.push(`/write/${postId}`)}>
              Keep as Draft
            </SecondaryButton>
          </>
        )}

        {step === "issues" && (
          <>
            <p className="text-[13px] text-text-muted">
              Fix the required items below before this article can be published.
            </p>
            <div className="mt-6 space-y-3">
              {issues.map((issue) => (
                <button
                  key={issue.title}
                  type="button"
                  onClick={() =>
                    issue.step === "editor" ? router.push(`/write/${postId}`) : goTo(issue.step)
                  }
                  className="flex w-full gap-3 rounded-card border border-error/40 bg-error/10 p-3.5 text-left"
                >
                  <span aria-hidden="true" className="text-[17px] font-bold leading-5 text-error">
                    !
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-error">{issue.title}</span>
                    <span className="mt-1 block text-xs leading-[1.5] text-text-muted">
                      {issue.detail}
                    </span>
                  </span>
                </button>
              ))}
              {issues.length === 0 && !serverError && (
                <p className="rounded-card border border-border bg-card p-4 text-[13px] text-text-muted">
                  Nothing left to fix.
                </p>
              )}
            </div>
            <PrimaryButton onClick={() => router.push(`/write/${postId}`)}>
              Return to Editor
            </PrimaryButton>
            {serverError && (
              <div className="mt-5 rounded-card border border-border bg-card p-4">
                <p className="text-[13px] font-semibold text-text">Couldn&apos;t publish right now</p>
                <p className="mt-1.5 text-xs leading-[1.5] text-text-muted">
                  Your draft is still saved. Check your connection and try again.
                </p>
                <button
                  type="button"
                  onClick={() => void publish()}
                  disabled={isPublishing}
                  className="mt-3 text-xs font-semibold text-accent-soft focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {isPublishing ? "Retrying…" : "Retry publishing"}
                </button>
              </div>
            )}
          </>
        )}

        {step === "done" && (
          <div className="pt-10 text-center">
            <span className="mx-auto flex size-[88px] items-center justify-center rounded-full bg-accent">
              <CheckIcon className="size-10 text-accent-contrast" aria-hidden="true" />
            </span>
            <h2 className="mt-8 text-2xl font-bold text-text">Your article is live</h2>
            <p className="mx-auto mt-3 max-w-[303px] text-sm leading-[1.5] text-text-muted">
              It can now appear in feeds, search and your writer profile according to its visibility
              settings.
            </p>
            {publishedSlug && (
              <div className="mt-8 rounded-card border border-border bg-card p-4 text-left">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-text-faint">
                  Article URL
                </p>
                <p className="mt-2 break-all text-[11px] text-text">
                  {articleUrlBase}/article/{publishedSlug}
                </p>
              </div>
            )}
            <PrimaryButton
              onClick={() =>
                router.push(publishedSlug ? `/article/${encodeURIComponent(publishedSlug)}` : "/")
              }
            >
              View Article
            </PrimaryButton>
            <SecondaryButton onClick={() => router.push("/write")}>Write Another</SecondaryButton>
          </div>
        )}
      </div>
    </main>
  );
}

function SettingRow({
  label,
  value,
  placeholder,
  highlight = false,
  onClick,
}: {
  label: string;
  value: string | null;
  placeholder?: string;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-card border px-3.5 py-3 text-left transition-colors ${
        highlight ? "border-accent bg-accent/10" : "border-border bg-card hover:bg-surface"
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-text">{label}</span>
        <span className="mt-1 block truncate text-[11px] text-text-muted">
          {value ?? placeholder ?? "—"}
        </span>
      </span>
      <span aria-hidden="true" className="text-[19px] leading-none text-text-muted">
        ›
      </span>
    </button>
  );
}

function ChoiceCard({
  selected,
  title,
  copy,
  disabled = false,
  onSelect,
}: {
  selected: boolean;
  title: string;
  copy: string;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`flex w-full gap-3 rounded-card border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        selected ? "border-accent bg-accent/10" : "border-border bg-card"
      }`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
          selected ? "border-accent" : "border-text-muted"
        }`}
      >
        {selected && <span className="size-2 rounded-full bg-accent" />}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-text">{title}</span>
        <span className="mt-1.5 block text-xs leading-[1.5] text-text-muted">{copy}</span>
      </span>
    </button>
  );
}

function OptionRow({
  selected,
  label,
  onSelect,
}: {
  selected: boolean;
  label: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-control border px-4 py-3 text-left text-sm transition-colors ${
        selected
          ? "border-accent bg-accent/10 font-semibold text-text"
          : "border-border font-medium text-text-muted hover:text-text"
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${
          selected ? "border-accent" : "border-text-muted"
        }`}
      >
        {selected && <span className="size-1.5 rounded-full bg-accent" />}
      </span>
      {label}
    </button>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="text-right text-xs font-semibold text-text">{value}</dd>
    </div>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-8 flex h-12 w-full items-center justify-center rounded-card bg-accent text-sm font-bold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-accent"
    >
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 flex h-12 w-full items-center justify-center rounded-card border border-border bg-card text-sm font-bold text-text transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent"
    >
      {children}
    </button>
  );
}
