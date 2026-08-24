"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type CategoryFields = {
  name: string;
  publicLabel: string;
  meaning: string;
  criteria: string;
  isActive: boolean;
  applicationsOpen: boolean;
};

// The edit half of one Verification Categories row — the system-side
// admin concept (distinct from reviewing Requests). The PATCH revalidates
// staff + fields server-side; toggles apply immediately, text edits
// behind an explicit Save.
export function CategoryEditor({
  slug,
  initial,
}: {
  slug: string;
  initial: CategoryFields;
}) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [fields, setFields] = useState(initial);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function patch(body: Partial<CategoryFields>) {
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
    const ok = await patch({
      name: fields.name,
      publicLabel: fields.publicLabel,
      meaning: fields.meaning,
      criteria: fields.criteria,
    });
    if (ok) setIsEditing(false);
  }

  const toggle = (field: "isActive" | "applicationsOpen") => async () => {
    const next = !fields[field];
    setFields((current) => ({ ...current, [field]: next }));
    const ok = await patch({ [field]: next });
    if (!ok) setFields((current) => ({ ...current, [field]: !next }));
  };

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleChip label="Active" on={fields.isActive} disabled={isSaving} onClick={toggle("isActive")} />
        <ToggleChip
          label="Applications open"
          on={fields.applicationsOpen}
          disabled={isSaving}
          onClick={toggle("applicationsOpen")}
        />
        <button
          type="button"
          onClick={() => setIsEditing((current) => !current)}
          className="rounded-pill border border-border px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:bg-surface-hover"
        >
          {isEditing ? "Close" : "Edit"}
        </button>
      </div>

      {error && <p className="mt-2 text-xs text-error">{error}</p>}

      {isEditing && (
        <div className="mt-3 flex flex-col gap-3 rounded-card border border-border bg-canvas p-4">
          <Field label="Name (admin + apply form)">
            <input
              value={fields.name}
              maxLength={80}
              onChange={(event) => setFields((c) => ({ ...c, name: event.target.value }))}
              className="cat-input"
            />
          </Field>
          <Field label="Public label (shown on the badge)">
            <input
              value={fields.publicLabel}
              maxLength={80}
              onChange={(event) => setFields((c) => ({ ...c, publicLabel: event.target.value }))}
              className="cat-input"
            />
          </Field>
          <Field label="Meaning (shown when a reader taps the badge)">
            <textarea
              value={fields.meaning}
              rows={3}
              maxLength={2000}
              onChange={(event) => setFields((c) => ({ ...c, meaning: event.target.value }))}
              className="cat-input resize-y"
            />
          </Field>
          <Field label="Criteria (shown to applicants)">
            <textarea
              value={fields.criteria}
              rows={3}
              maxLength={2000}
              onChange={(event) => setFields((c) => ({ ...c, criteria: event.target.value }))}
              className="cat-input resize-y"
            />
          </Field>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void saveText()}
            className="btn-primary h-10 rounded-pill text-sm font-semibold text-accent-contrast hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      )}
    </div>
  );
}

function ToggleChip({
  label,
  on,
  disabled,
  onClick,
}: {
  label: string;
  on: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-pill px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
        on ? "bg-accent/15 text-accent" : "border border-border text-text-muted hover:text-text"
      }`}
    >
      {label}: {on ? "On" : "Off"}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-text-muted">
      {label}
      <span className="mt-1.5 block [&_.cat-input]:w-full [&_.cat-input]:rounded-control [&_.cat-input]:border [&_.cat-input]:border-border [&_.cat-input]:bg-message-input [&_.cat-input]:px-3 [&_.cat-input]:py-2 [&_.cat-input]:text-sm [&_.cat-input]:text-text [&_.cat-input]:outline-none [&_.cat-input]:focus:border-accent">
        {children}
      </span>
    </label>
  );
}
