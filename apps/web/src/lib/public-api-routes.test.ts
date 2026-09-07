import { describe, expect, it } from "vitest";
import { isPublicApiPath } from "./public-api-routes";

describe("isPublicApiPath", () => {
  it("lets the auth endpoints through, or verifying would be impossible", () => {
    // The account is unverified precisely while it is using these.
    expect(isPublicApiPath("/api/auth/sign-up/email")).toBe(true);
    expect(isPublicApiPath("/api/auth/email-otp/verify-email")).toBe(true);
    expect(isPublicApiPath("/api/auth/sign-in/email")).toBe(true);
  });

  it("lets provider webhooks through — they carry a signature, not a session", () => {
    expect(isPublicApiPath("/api/webhooks/paddle")).toBe(true);
  });

  it("lets the dashboard API through — it has its own auth system", () => {
    expect(isPublicApiPath("/api/admin/verification/applications")).toBe(true);
  });

  it("lets the public read-only lists through", () => {
    expect(isPublicApiPath("/api/taxonomy")).toBe(true);
    expect(isPublicApiPath("/api/verification/categories")).toBe(true);
    expect(isPublicApiPath("/api/geo/regions")).toBe(true);
  });

  it("gates everything an unverified account could otherwise abuse", () => {
    for (const path of [
      "/api/articles/abc/comments",
      "/api/conversations",
      "/api/messages/abc",
      "/api/reports",
      "/api/follow/abc",
      "/api/user/avatar",
      "/api/support-tickets",
      "/api/verification/applications",
      "/api/bookmarks",
    ]) {
      expect(isPublicApiPath(path), path).toBe(false);
    }
  });

  it("matches whole segments, so a lookalike route is not exempted", () => {
    // The trap a bare startsWith("/api/auth") would fall into: these are
    // different routes that merely begin with the same letters, and each
    // would have been silently public.
    expect(isPublicApiPath("/api/authors")).toBe(false);
    expect(isPublicApiPath("/api/administrators")).toBe(false);
    expect(isPublicApiPath("/api/webhooks-debug")).toBe(false);
  });

  it("does not exempt a path that merely contains an exempt one", () => {
    expect(isPublicApiPath("/api/articles/x/api/auth/")).toBe(false);
    // Exact-path entries are exact: a sub-path under them is not public.
    expect(isPublicApiPath("/api/taxonomy/secret")).toBe(false);
  });
});
