import { describe, expect, it } from "vitest";
import { clientIpFromHeaders } from "@/lib/client-ip";

const headersOf = (init: Record<string, string>) => new Headers(init);

// Every per-IP rate limit on the site is built on this function, so getting
// it wrong is not a formatting bug — it is a one-header bypass of every
// limit that counts by IP.
describe("clientIpFromHeaders", () => {
  it("trusts X-Real-IP, which Nginx overwrites on every proxied request", () => {
    expect(clientIpFromHeaders(headersOf({ "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
  });

  it("takes the LAST X-Forwarded-For entry — the one our own proxy appended", () => {
    // Everything before the last entry is whatever the client sent us.
    expect(
      clientIpFromHeaders(headersOf({ "x-forwarded-for": "198.51.100.9, 203.0.113.7" })),
    ).toBe("203.0.113.7");
  });

  it("cannot be fooled by a forged first entry", () => {
    const forged = clientIpFromHeaders(
      headersOf({ "x-forwarded-for": "1.1.1.1, 2.2.2.2, 203.0.113.7" }),
    );
    expect(forged).toBe("203.0.113.7");
    expect(forged).not.toBe("1.1.1.1");
  });

  it("prefers X-Real-IP over X-Forwarded-For when both are present", () => {
    expect(
      clientIpFromHeaders(
        headersOf({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1, 9.9.9.9" }),
      ),
    ).toBe("203.0.113.7");
  });

  it("returns null rather than a placeholder when nothing parses as an IP", () => {
    expect(clientIpFromHeaders(headersOf({}))).toBeNull();
    expect(clientIpFromHeaders(headersOf({ "x-real-ip": "not-an-ip" }))).toBeNull();
    // 300 is not a valid octet — a test of mine once generated addresses like
    // this and quietly landed two "different" callers in the same bucket.
    expect(clientIpFromHeaders(headersOf({ "x-real-ip": "203.0.113.300" }))).toBeNull();
  });

  it("accepts IPv6", () => {
    expect(clientIpFromHeaders(headersOf({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
  });

  it("ignores whitespace around a forwarded entry", () => {
    expect(clientIpFromHeaders(headersOf({ "x-forwarded-for": "1.1.1.1,   203.0.113.7  " }))).toBe(
      "203.0.113.7",
    );
  });
});
