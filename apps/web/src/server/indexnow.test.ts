import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { INDEXNOW_KEY } from "./indexnow";

// The protocol's whole verification is: the key you send must match the file
// you serve. They live in two places by necessity — a constant the server
// sends, and a static file the engine fetches — so this is the one thing
// worth a test. A rename or a regenerated key that touches only one of them
// fails here rather than silently turning every submission into a 403.
describe("IndexNow key", () => {
  const keyFile = join(process.cwd(), "public", `${INDEXNOW_KEY}.txt`);

  it("is served at /<key>.txt", () => {
    expect(() => readFileSync(keyFile)).not.toThrow();
  });

  it("has the key as its entire contents", () => {
    expect(readFileSync(keyFile, "utf8").trim()).toBe(INDEXNOW_KEY);
  });

  it("is in the length the protocol accepts", () => {
    expect(INDEXNOW_KEY.length).toBeGreaterThanOrEqual(8);
    expect(INDEXNOW_KEY.length).toBeLessThanOrEqual(128);
    expect(INDEXNOW_KEY).toMatch(/^[a-zA-Z0-9-]+$/);
  });
});
