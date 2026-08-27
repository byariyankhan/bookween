"use client";

import { useEffect, useState } from "react";
import { Toast, useToast } from "@/components/ui/toast";
import {
  MUTABLE_NOTIFICATION_TYPES,
  NOTIFICATION_PREF_LABELS,
  type MutableNotificationType,
} from "@/lib/notification-prefs";

// 11.08 Notification Settings (662:97). A switch per social notification
// type, and a plain line saying what cannot be switched off.
//
// Each toggle saves on the tap rather than behind a Save button: there is
// nothing to review, and a settings screen that silently discards a flick
// because you left without pressing Save is worse than one extra request.
export function NotificationSettingsForm() {
  const { toast, showToast } = useToast();
  const [muted, setMuted] = useState<MutableNotificationType[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [busy, setBusy] = useState<MutableNotificationType | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/user/notification-settings");
      if (response.ok) {
        const body = (await response.json()) as { muted: MutableNotificationType[] };
        setMuted(body.muted);
      }
      setIsLoaded(true);
    })();
  }, []);

  async function toggle(type: MutableNotificationType) {
    if (busy) return;
    const next = muted.includes(type)
      ? muted.filter((item) => item !== type)
      : [...muted, type];

    // Optimistic, then rolled back on failure — the switch has to move
    // under the finger, and the truth is one request away either way.
    const previous = muted;
    setMuted(next);
    setBusy(type);
    const response = await fetch("/api/user/notification-settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ muted: next }),
    });
    setBusy(null);
    if (!response.ok) {
      setMuted(previous);
      showToast("Couldn't save that — try again.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] leading-5 text-text-muted">
        Choose what Bookween tells you about. Everything is on until you turn it off.
      </p>

      <div className="divide-y divide-border rounded-2xl border border-border bg-card">
        {MUTABLE_NOTIFICATION_TYPES.map((type) => {
          const label = NOTIFICATION_PREF_LABELS[type];
          const isOn = !muted.includes(type);
          return (
            <div key={type} className="flex items-center gap-4 px-4 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-text">{label.title}</span>
                <span className="mt-0.5 block text-xs leading-4 text-text-muted">
                  {label.body}
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isOn}
                aria-label={label.title}
                disabled={!isLoaded || busy !== null}
                onClick={() => void toggle(type)}
                className={`relative h-6 w-11 shrink-0 rounded-pill transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 ${
                  isOn ? "bg-accent" : "bg-surface-hover"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-1 size-4 rounded-full bg-text transition-transform ${
                    isOn ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* Not a toggle, because it must not be one. A verification decision,
          a moderation outcome or an earnings change is a consequence for
          the account — a switch that hid those would be a switch for
          losing your own bad news. */}
      <p className="text-xs leading-[18px] text-text-muted">
        Decisions about your account always come through — verification results, moderation
        outcomes and anything that affects your earnings can&apos;t be turned off.
      </p>

      <Toast message={toast} />
    </div>
  );
}
