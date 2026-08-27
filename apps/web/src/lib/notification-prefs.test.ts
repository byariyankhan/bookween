import { describe, expect, it } from "vitest";
import {
  isMutableNotificationType,
  MUTABLE_NOTIFICATION_TYPES,
  normalizeMutedTypes,
} from "@/lib/notification-prefs";

describe("mutable notification types", () => {
  it("never lets a decision about the account be silenced", () => {
    // The whole point of the shorter list: a verification result, a
    // moderation outcome or an earnings change is a consequence, not
    // somebody being sociable at you.
    for (const type of [
      "verification_approved",
      "verification_rejected",
      "report_resolved",
      "report_dismissed",
      "content_removed",
      "monetization_approved",
      "monetization_rejected",
    ]) {
      expect(isMutableNotificationType(type)).toBe(false);
    }
  });

  it("covers the social types", () => {
    expect([...MUTABLE_NOTIFICATION_TYPES].sort()).toEqual(
      ["comment", "follow", "friend_accept", "friend_request", "like"].sort(),
    );
  });
});

describe("normalizeMutedTypes", () => {
  it("drops anything unknown rather than storing it", () => {
    expect(normalizeMutedTypes(["like", "content_removed", "nonsense"])).toEqual(["like"]);
  });

  it("treats a non-array as nothing muted", () => {
    expect(normalizeMutedTypes(null)).toEqual([]);
    expect(normalizeMutedTypes("like")).toEqual([]);
  });
});
