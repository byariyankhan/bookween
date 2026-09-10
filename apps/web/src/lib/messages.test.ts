import { describe, expect, it } from "vitest";
import {
  lastSeenMessageId,
  ownEnvelopeKey,
  sentBeforeThisDeviceWasAuthorized,
  type ChatMessage,
} from "./messages";

const at = (minute: number, from: "me" | "them", id: string): ChatMessage => ({
  id,
  from,
  text: id,
  createdAt: new Date(Date.UTC(2026, 8, 8, 10, minute)).toISOString(),
});

describe("lastSeenMessageId", () => {
  const thread = [
    at(1, "me", "m1"),
    at(2, "them", "t1"),
    at(3, "me", "m2"),
    at(4, "me", "m3"),
  ];

  it("marks the newest of my messages they have actually read", () => {
    // Read at 10:03 — covers m1 and m2, not m3. Only m2 is marked.
    const read = new Date(Date.UTC(2026, 8, 8, 10, 3)).toISOString();
    expect(lastSeenMessageId(thread, read)).toBe("m2");
  });

  it("says nothing when they have never read the thread", () => {
    // The common case for a message request nobody opened. A "Seen" here
    // would be a plain lie to the sender.
    expect(lastSeenMessageId(thread, null)).toBeNull();
  });

  it("says nothing when their read mark predates everything I sent", () => {
    const read = new Date(Date.UTC(2026, 8, 8, 9, 0)).toISOString();
    expect(lastSeenMessageId(thread, read)).toBeNull();
  });

  it("never marks the other person's own message", () => {
    // Read at 10:02 covers t1 (theirs) and m1 (mine). The mark belongs on
    // m1 — putting it on t1 would tell them they had seen themselves.
    const read = new Date(Date.UTC(2026, 8, 8, 10, 2)).toISOString();
    expect(lastSeenMessageId(thread, read)).toBe("m1");
  });

  it("marks the last message when they have read everything", () => {
    const read = new Date(Date.UTC(2026, 8, 8, 11, 0)).toISOString();
    expect(lastSeenMessageId(thread, read)).toBe("m3");
  });

  it("counts a message read at the very same instant as seen", () => {
    // The read mark is written when the thread is opened, which for a
    // message that arrives into an open thread is the same moment. An
    // exclusive comparison would leave that one permanently unmarked.
    expect(lastSeenMessageId([at(5, "me", "only")], at(5, "me", "x").createdAt)).toBe("only");
  });

  it("refuses a read mark that is not a real time", () => {
    expect(lastSeenMessageId(thread, "not-a-date")).toBeNull();
  });

  it("says nothing for a thread with none of my messages in it", () => {
    const read = new Date(Date.UTC(2026, 8, 8, 11, 0)).toISOString();
    expect(lastSeenMessageId([at(1, "them", "t1")], read)).toBeNull();
  });
});

describe("sentBeforeThisDeviceWasAuthorized", () => {
  const message = (extra: Partial<ChatMessage>): ChatMessage => ({
    ...at(0, "them", "m"),
    ...extra,
  });

  it("is true for an encrypted message with no envelope for this device", () => {
    expect(sentBeforeThisDeviceWasAuthorized(
      message({ encrypted: true, senderDeviceId: "laptop-1", wrappedKey: null }),
    )).toBe(true);
  });

  it("is false once this device has an envelope", () => {
    expect(sentBeforeThisDeviceWasAuthorized(
      message({ encrypted: true, senderDeviceId: "laptop-1", wrappedKey: "d3Jh" }),
    )).toBe(false);
  });

  it("is false for a message written before per-device keys existed", () => {
    // No sender device at all: it decrypts through the old user-level pair, so
    // a missing envelope says nothing about when this device was authorized.
    expect(sentBeforeThisDeviceWasAuthorized(
      message({ encrypted: true, senderDeviceId: null, wrappedKey: null }),
    )).toBe(false);
  });

  it("is false for a message that was never encrypted", () => {
    expect(sentBeforeThisDeviceWasAuthorized(
      message({ encrypted: false, senderDeviceId: "laptop-1", wrappedKey: null }),
    )).toBe(false);
  });
});

describe("ownEnvelopeKey", () => {
  const envelopes = [
    { deviceId: "peer-phone", wrappedKey: "cGVlcg" },
    { deviceId: "my-laptop", wrappedKey: "bGFwdG9w" },
    { deviceId: "my-phone", wrappedKey: "cGhvbmU" },
  ];

  it("hands the sender back the envelope it wrapped for itself", () => {
    expect(ownEnvelopeKey("my-phone", envelopes)).toBe("cGhvbmU");
  });

  it("never hands back another device's envelope", () => {
    // The peer's envelope would not open here, and a bubble drawn from it
    // reads "can't be opened on this device" — worse than the truth.
    expect(ownEnvelopeKey("unlisted-phone", envelopes)).toBeNull();
  });

  it("is null for a client that predates per-device keys", () => {
    expect(ownEnvelopeKey(null, envelopes)).toBeNull();
  });

  it("closes the loop: a sent message never reads as before-this-device", () => {
    // The bug this pair exists to prevent. The send reply is the one row a
    // client draws without fetching it, so build that row exactly as the
    // server now does and ask the thread's own question of it.
    const sent: ChatMessage = {
      id: "01932f00-0000-7000-8000-000000000001",
      from: "me",
      text: "Y2lwaGVy",
      encrypted: true,
      senderDeviceId: "my-phone",
      wrappedKey: ownEnvelopeKey("my-phone", envelopes),
      createdAt: new Date().toISOString(),
    };
    expect(sentBeforeThisDeviceWasAuthorized(sent)).toBe(false);
  });
});
