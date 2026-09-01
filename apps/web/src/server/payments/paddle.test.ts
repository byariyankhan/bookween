import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { readPaddleConfig, verifyPaddleSignature } from "./paddle";

const SECRET = "pdl_ntfset_secret_for_tests";

function sign(rawBody: string, ts: number, secret = SECRET): string {
  const h1 = createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex");
  return `ts=${ts};h1=${h1}`;
}

describe("verifyPaddleSignature", () => {
  const body = JSON.stringify({ event_id: "evt_1", event_type: "transaction.completed" });
  const nowMs = 1_756_000_000_000;
  const ts = Math.floor(nowMs / 1000);

  it("accepts a correctly signed fresh payload", () => {
    expect(
      verifyPaddleSignature({
        rawBody: body,
        signatureHeader: sign(body, ts),
        secret: SECRET,
        nowMs,
      }),
    ).toBe(true);
  });

  it("rejects a tampered body", () => {
    expect(
      verifyPaddleSignature({
        rawBody: body.replace("evt_1", "evt_2"),
        signatureHeader: sign(body, ts),
        secret: SECRET,
        nowMs,
      }),
    ).toBe(false);
  });

  it("rejects the wrong secret", () => {
    expect(
      verifyPaddleSignature({
        rawBody: body,
        signatureHeader: sign(body, ts, "some-other-secret"),
        secret: SECRET,
        nowMs,
      }),
    ).toBe(false);
  });

  it("rejects a stale timestamp (replay)", () => {
    const staleTs = ts - 6 * 60; // one minute past the 5-minute window
    expect(
      verifyPaddleSignature({
        rawBody: body,
        signatureHeader: sign(body, staleTs),
        secret: SECRET,
        nowMs,
      }),
    ).toBe(false);
  });

  it("rejects a missing or malformed header", () => {
    expect(
      verifyPaddleSignature({ rawBody: body, signatureHeader: null, secret: SECRET, nowMs }),
    ).toBe(false);
    expect(
      verifyPaddleSignature({ rawBody: body, signatureHeader: "h1=", secret: SECRET, nowMs }),
    ).toBe(false);
    expect(
      verifyPaddleSignature({
        rawBody: body,
        signatureHeader: `ts=${ts};h1=not-hex-at-all`,
        secret: SECRET,
        nowMs,
      }),
    ).toBe(false);
  });

  it("accepts when any h1 candidate matches (secret rotation)", () => {
    const good = createHmac("sha256", SECRET).update(`${ts}:${body}`).digest("hex");
    const stale = createHmac("sha256", "rotated-away").update(`${ts}:${body}`).digest("hex");
    expect(
      verifyPaddleSignature({
        rawBody: body,
        signatureHeader: `ts=${ts};h1=${stale};h1=${good}`,
        secret: SECRET,
        nowMs,
      }),
    ).toBe(true);
  });
});

describe("readPaddleConfig", () => {
  const complete = {
    PADDLE_ENV: "sandbox",
    PADDLE_API_KEY: "key",
    PADDLE_CLIENT_TOKEN: "token",
    PADDLE_WEBHOOK_SECRET: "secret",
  };

  it("reads a complete sandbox config", () => {
    expect(readPaddleConfig(complete)).toEqual({
      environment: "sandbox",
      apiKey: "key",
      clientToken: "token",
      webhookSecret: "secret",
    });
  });

  it("is null when anything is missing or the env name is wrong", () => {
    expect(readPaddleConfig({})).toBeNull();
    expect(readPaddleConfig({ ...complete, PADDLE_ENV: "live" })).toBeNull();
    expect(readPaddleConfig({ ...complete, PADDLE_API_KEY: undefined })).toBeNull();
    expect(readPaddleConfig({ ...complete, PADDLE_WEBHOOK_SECRET: "" })).toBeNull();
  });
});
