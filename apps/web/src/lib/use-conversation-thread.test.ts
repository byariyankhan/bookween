import { describe, expect, it } from "vitest";
import { needsOpeningPage } from "./use-conversation-thread";

// The state a thread is in before anything has been fetched.
const EMPTY = { loaded: false, envelopesFor: null };

describe("needsOpeningPage", () => {
  it("fetches a thread that has never been loaded", () => {
    expect(needsOpeningPage(EMPTY, "this-browser")).toBe(true);
  });

  it("does not refetch a thread already loaded for this device", () => {
    expect(needsOpeningPage({ loaded: true, envelopesFor: "this-browser" }, "this-browser")).toBe(
      false,
    );
  });

  it("refetches the page loaded before the device id arrived", () => {
    // The bug. IndexedDB answers a beat after the thread mounts, so the first
    // page is fetched with no device and comes back with no envelopes — every
    // message in it reading "sent before this device was authorized". Marking
    // it loaded left it that way for as long as the tab stayed open.
    expect(needsOpeningPage({ loaded: true, envelopesFor: null }, "this-browser")).toBe(true);
  });

  it("refetches when the browser starts answering as a different device", () => {
    // Site data cleared in another tab, or a second account signed in: the
    // rows on screen are addressed to a device this browser no longer is.
    expect(needsOpeningPage({ loaded: true, envelopesFor: "old-browser" }, "new-browser")).toBe(
      true,
    );
  });

  it("settles on a browser that can hold no key at all", () => {
    // No IndexedDB, so no device, ever. It gets rows it cannot open — which is
    // what it would have got anyway — and must not refetch them in a loop.
    expect(needsOpeningPage({ loaded: true, envelopesFor: null }, null)).toBe(false);
    expect(needsOpeningPage({ loaded: true, envelopesFor: null }, undefined)).toBe(false);
  });
});
