"use client";

import { useEffect, useState } from "react";
import { useDeviceId } from "@/lib/message-key-store";

type Device = {
  deviceId: string;
  label: string | null;
  addedAt: string;
  lastSeenAt: string;
};

function when(value: string) {
  const date = new Date(value);
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Every device that can read this reader's messages, and the one control that
// matters: taking one away.
//
// The list is the device dimension migration 0075 introduced — one key per
// device rather than one per person — and this screen is the last piece of it
// the contract still listed as missing (multi-device-encryption.md). The app
// has had it since it shipped; the site had the routes and no page.
//
// Its two sentences are the app's, word for word. They are not decoration:
// the forward-only window and the ten-device cap are both security properties
// a reader has to know about before they decide what to remove.
export function DevicesList({ userId }: { userId: string }) {
  const { deviceId: thisDeviceId } = useDeviceId(userId);
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A promise chain rather than an awaited call in the effect body: the
  // linter reads a synchronous `await` here as a cascading render, and
  // `useDeviceId` right above already settles state this way.
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/v1/me/devices")
      .then((response) => (response.ok ? (response.json() as Promise<{ devices: Device[] }>) : null))
      .then((body) => {
        if (cancelled) return;
        if (body) setDevices(body.devices);
        else setError("Couldn't load your devices — try again.");
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load your devices — try again.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function revoke(device: Device) {
    setBusyId(device.deviceId);
    setError(null);
    const response = await fetch(`/api/v1/me/devices/${encodeURIComponent(device.deviceId)}`, {
      method: "DELETE",
    });
    setBusyId(null);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't remove that device — try again.");
      return;
    }
    setDevices((current) => current?.filter((row) => row.deviceId !== device.deviceId) ?? null);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-6 text-text-muted">
        Authorizing a device opens a window from that moment on. It can read messages sent after it
        was added and never the ones before — that is what keeps a device someone takes tomorrow
        from reading everything you have ever said.
      </p>
      <p className="text-sm leading-6 text-text-muted">
        Bookween keeps ten devices. Adding an eleventh retires the one you have used least
        recently, and messages already sent to it stop opening there.
      </p>

      {error && <p className="text-sm text-error">{error}</p>}

      {devices === null ? (
        <p className="text-sm text-text-muted">Loading your devices…</p>
      ) : devices.length === 0 ? (
        <p className="text-sm text-text-muted">
          No devices yet. One is added the first time you open a conversation here.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {devices.map((device) => {
            const isThisOne = device.deviceId === thisDeviceId;
            return (
              <li
                key={device.deviceId}
                className="flex flex-col gap-2 rounded-card border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-text">
                    {/* Never invented. A made-up name here is worse than none,
                        because the reader would use it to decide what to remove. */}
                    {device.label ?? "Unnamed device"}
                  </span>
                  {isThisOne && (
                    <span className="rounded-pill bg-accent/[0.12] px-2 py-0.5 text-[11px] font-semibold text-accent">
                      This device
                    </span>
                  )}
                </div>
                <p className="text-xs leading-5 text-text-muted">
                  Added {when(device.addedAt)} · Last used {when(device.lastSeenAt)}
                </p>
                {!isThisOne && (
                  <div>
                    <button
                      type="button"
                      disabled={busyId === device.deviceId}
                      onClick={() => void revoke(device)}
                      className="rounded-pill border border-error/40 px-3 py-1.5 text-xs font-semibold text-error transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {busyId === device.deviceId ? "Removing…" : "Remove device"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
