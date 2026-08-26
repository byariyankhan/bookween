"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CategoryBadgeIcon } from "@/components/verification/verification-badges";
import { CheckIcon } from "@/components/ui/icons";
import { servicesTabLabel } from "@/lib/writer-services";

export type AdminCategoryRow = {
  slug: string;
  name: string;
  publicLabel: string;
  meaning: string;
  criteria: string;
  servicesLabel: string | null;
  isActive: boolean;
  applicationsOpen: boolean;
  verifiedCount: number;
  pendingApplications: number;
};

// The 494:4 table + right detail drawer. Replaces the old inline
// CategoryEditor rows: Manage opens the drawer, whose text sections edit
// the same fields through the same PATCH (staff + validation re-checked
// server-side), and whose two switches are the two settings that really
// exist — isActive and applicationsOpen. The frame's "Badge shown
// publicly" / "Requires manual review" toggles are rendered as fixed
// facts, not switches: badges are always public and every application is
// human-reviewed; a toggle that can't change anything would be a lie.
export function CategoriesManager({ categories }: { categories: AdminCategoryRow[] }) {
  const router = useRouter();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState({ name: "", publicLabel: "", meaning: "", criteria: "", servicesLabel: "" });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = categories.find((category) => category.slug === selectedSlug) ?? null;

  function openDrawer(slug: string) {
    const category = categories.find((c) => c.slug === slug);
    if (!category) return;
    setSelectedSlug(slug);
    setIsEditing(false);
    setError(null);
    setDraft({
      name: category.name,
      publicLabel: category.publicLabel,
      meaning: category.meaning,
      criteria: category.criteria,
      servicesLabel: category.servicesLabel ?? "",
    });
  }

  async function patch(slug: string, body: Record<string, unknown>) {
    setIsSaving(true);
    setError(null);
    const response = await fetch(`/api/admin/verification/categories/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setIsSaving(false);
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Couldn't save — try again.");
      return false;
    }
    router.refresh();
    return true;
  }

  async function saveText() {
    if (!selected) return;
    const ok = await patch(selected.slug, draft);
    if (ok) setIsEditing(false);
  }

  const criteriaItems = (text: string) =>
    text
      .split(/\n+|(?<=\.)\s+/)
      .map((item) => item.trim().replace(/\.$/, ""))
      .filter((item) => item.length > 0);

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1">
        <div className="overflow-hidden rounded-2xl border border-admin-border bg-admin-surface">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-admin-border p-6">
            <div className="min-w-0 max-w-[560px]">
              <h2 className="text-lg font-semibold leading-6 text-text">Verification Categories</h2>
              <p className="mt-1.5 text-[13px] leading-[18px] text-text-muted">
                Each category represents a specific basis for Bookween verification and uses its own
                public badge.
              </p>
            </div>
            <button
              type="button"
              disabled
              title="A new category needs its badge icon added to the code icon family first (verification-badges.tsx) — ask for it as a change."
              className="cursor-not-allowed rounded-lg bg-accent/40 px-4 py-2 text-[13px] font-semibold text-accent-contrast/70"
            >
              + Add Category
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-admin-border text-[13px] font-semibold text-text-muted">
                  <th scope="col" className="w-[60px] py-3 pl-5 font-semibold">Badge</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Category</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Public Label</th>
                  <th scope="col" className="w-[110px] py-3 pr-4 font-semibold">Verified</th>
                  <th scope="col" className="w-[90px] py-3 pr-4 font-semibold">Pending</th>
                  <th scope="col" className="w-[110px] py-3 pr-4 font-semibold">Status</th>
                  <th scope="col" className="w-[90px] py-3 pr-5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr
                    key={category.slug}
                    className={`border-b border-admin-border last:border-0 ${
                      category.slug === selectedSlug ? "bg-accent/8" : ""
                    }`}
                  >
                    <td className="py-3 pl-5">
                      <span className="flex size-8 items-center justify-center rounded-md bg-accent/12 text-accent">
                        <CategoryBadgeIcon slug={category.slug} className="size-4" aria-hidden="true" />
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[13px] font-semibold text-text">{category.name}</td>
                    <td className="py-3 pr-4 text-[13px] text-text-muted">{category.publicLabel}</td>
                    <td className="py-3 pr-4 text-[13px] text-text">
                      {category.verifiedCount.toLocaleString("en-US")}
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-text">
                      {category.pendingApplications.toLocaleString("en-US")}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="flex items-center gap-1.5 text-[13px] text-text">
                        <span
                          className={`size-1.5 rounded-full ${
                            category.isActive ? "bg-admin-positive" : "bg-admin-danger"
                          }`}
                        />
                        {category.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3 pr-5 text-right">
                      <button
                        type="button"
                        onClick={() => openDrawer(category.slug)}
                        className="text-[13px] font-semibold text-accent hover:text-accent-hover"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-4 text-xs leading-4 text-text-muted">
          A writer holds one verified category — their badge appears beside their name, and tapping
          it shows the category&apos;s meaning. Adding a brand-new category needs its badge icon in
          the code icon family first (verification-badges.tsx), so a category never launches with a
          generic seal.
        </p>
      </div>

      {selected && (
        <aside className="flex w-full flex-col gap-5 rounded-2xl border border-admin-border bg-admin-surface p-6 xl:w-[400px] xl:shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-text">{selected.name}</h2>
              <p className="mt-1 text-xs text-text-muted">Verification Category</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedSlug(null)}
              className="shrink-0 rounded-lg border border-admin-border bg-admin-sidebar px-3 py-1.5 text-[11px] font-semibold text-text hover:text-accent"
            >
              Close
            </button>
          </div>

          <hr className="border-admin-border" />

          <div className="flex flex-col items-center gap-3 rounded-xl bg-admin-sidebar p-6">
            <span className="flex size-14 items-center justify-center rounded-xl border-[1.5px] border-accent bg-accent/12 text-accent">
              <CategoryBadgeIcon slug={selected.slug} className="size-6" aria-hidden="true" />
            </span>
            <p className="text-[15px] font-bold text-text">{selected.publicLabel}</p>
            <p className="text-[11px] text-text-muted">
              Services tab: {selected.servicesLabel?.trim() || servicesTabLabel(selected.slug)}
              {selected.servicesLabel?.trim() ? " (custom)" : " (auto)"}
            </p>
          </div>

          {error && <p className="text-[13px] text-admin-danger">{error}</p>}

          {isEditing ? (
            <div className="flex flex-col gap-4">
              <DrawerField label="Name (admin + apply form)">
                <input
                  value={draft.name}
                  maxLength={80}
                  onChange={(event) => setDraft((c) => ({ ...c, name: event.target.value }))}
                  className="drawer-input"
                />
              </DrawerField>
              <DrawerField label="Public label (shown on the badge)">
                <input
                  value={draft.publicLabel}
                  maxLength={80}
                  onChange={(event) => setDraft((c) => ({ ...c, publicLabel: event.target.value }))}
                  className="drawer-input"
                />
              </DrawerField>
              <DrawerField label="Badge meaning (shown when a reader taps the badge)">
                <textarea
                  value={draft.meaning}
                  rows={4}
                  maxLength={2000}
                  onChange={(event) => setDraft((c) => ({ ...c, meaning: event.target.value }))}
                  className="drawer-input resize-y"
                />
              </DrawerField>
              <DrawerField label="Profile Services-tab label (blank = automatic)">
                <input
                  value={draft.servicesLabel}
                  maxLength={30}
                  placeholder={`Auto: ${servicesTabLabel(selected.slug)}`}
                  onChange={(event) => setDraft((c) => ({ ...c, servicesLabel: event.target.value }))}
                  className="drawer-input"
                />
                <p className="mt-1 text-[11px] text-text-muted">
                  What this badge&apos;s writer profiles call their offerings tab (books, portfolio,
                  services...). Leave blank to use the automatic label.
                </p>
              </DrawerField>
              <DrawerField label="Verification criteria (shown to applicants; one per line)">
                <textarea
                  value={draft.criteria}
                  rows={4}
                  maxLength={2000}
                  onChange={(event) => setDraft((c) => ({ ...c, criteria: event.target.value }))}
                  className="drawer-input resize-y"
                />
              </DrawerField>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setIsEditing(false);
                    setError(null);
                  }}
                  className="flex-1 rounded-lg border border-admin-border py-2.5 text-[13px] font-semibold text-text hover:bg-admin-sidebar disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void saveText()}
                  className="flex-1 rounded-lg bg-accent py-2.5 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-60"
                >
                  {isSaving ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.5px] text-text-muted">
                  Badge Meaning
                </h3>
                <p className="mt-1.5 whitespace-pre-line text-[13px] leading-[18px] text-body">
                  {selected.meaning}
                </p>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.5px] text-text-muted">
                  Important Note
                </h3>
                <p className="mt-1.5 text-xs leading-4 text-text-muted">
                  Verification confirms the person&apos;s reviewed professional standing. It does not
                  mean Bookween endorses every opinion, claim, or article they publish.
                </p>
              </section>

              <hr className="border-admin-border" />

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.5px] text-text-muted">
                  Verification Criteria
                </h3>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {criteriaItems(selected.criteria).map((item) => (
                    <li key={item} className="flex items-start gap-2 text-[13px] text-body">
                      <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-accent" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>

              <hr className="border-admin-border" />

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.5px] text-text-muted">
                  Badge Preview
                </h3>
                <p className="mt-2 flex items-center gap-2 rounded-lg bg-admin-sidebar p-3">
                  <span className="text-[13px] font-semibold text-text">A Writer&apos;s Name</span>
                  <span className="flex size-4 items-center justify-center rounded-full bg-accent text-white">
                    <CategoryBadgeIcon slug={selected.slug} className="size-2.5" aria-hidden="true" />
                  </span>
                  <span className="text-xs text-text-muted">{selected.publicLabel}</span>
                </p>
              </section>

              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="rounded-lg border border-admin-border py-2.5 text-[13px] font-semibold text-text hover:bg-admin-sidebar"
              >
                Edit details
              </button>
            </div>
          )}

          <hr className="border-admin-border" />

          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.5px] text-text-muted">
              Category Settings
            </h3>
            <SettingSwitch
              key={`${selected.slug}-active-${selected.isActive}`}
              label="Active"
              on={selected.isActive}
              disabled={isSaving}
              onToggle={(next) => patch(selected.slug, { isActive: next })}
            />
            <SettingSwitch
              key={`${selected.slug}-apps-${selected.applicationsOpen}`}
              label="Allow new applications"
              on={selected.applicationsOpen}
              disabled={isSaving}
              onToggle={(next) => patch(selected.slug, { applicationsOpen: next })}
            />
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-text">Badge shown publicly</span>
              <span className="text-xs text-text-muted">Always</span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-text">Requires manual review</span>
              <span className="text-xs text-text-muted">Always</span>
            </div>
          </section>
        </aside>
      )}
    </div>
  );
}

// Optimistic: flips instantly, rolls back if the PATCH fails. The parent
// keys this by the server value, so a router.refresh() that lands with a
// different truth simply remounts it in the right state.
function SettingSwitch({
  label,
  on,
  disabled,
  onToggle,
}: {
  label: string;
  on: boolean;
  disabled: boolean;
  onToggle: (next: boolean) => Promise<boolean>;
}) {
  const [localOn, setLocalOn] = useState(on);
  return (
    <div className="flex items-center justify-between">
      <span className="text-[13px] text-text">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={localOn}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          const next = !localOn;
          setLocalOn(next);
          void onToggle(next).then((ok) => {
            if (!ok) setLocalOn(!next);
          });
        }}
        className={`relative h-5 w-9 rounded-full transition-colors disabled:opacity-60 ${
          localOn ? "bg-accent" : "bg-admin-border"
        }`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-white transition-transform ${
            localOn ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

function DrawerField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-text-muted">
      {label}
      <span className="mt-1.5 block [&_.drawer-input]:w-full [&_.drawer-input]:rounded-lg [&_.drawer-input]:border [&_.drawer-input]:border-admin-border [&_.drawer-input]:bg-admin-sidebar [&_.drawer-input]:px-3 [&_.drawer-input]:py-2 [&_.drawer-input]:text-[13px] [&_.drawer-input]:text-text [&_.drawer-input]:outline-none [&_.drawer-input]:focus:border-accent">
        {children}
      </span>
    </label>
  );
}
