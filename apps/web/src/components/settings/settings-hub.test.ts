import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ONBOARDING_PATHS } from "@/lib/onboarding";

// A row has to open something.
//
// Settings › Language and Settings › Interests linked at
// `/onboarding/language` and `/onboarding/interests`, and `proxy.ts` answers
// those with a redirect to "/" the moment all three onboarding answers exist
// — "the steps are done, so they are no longer a place to be". Both rows
// therefore dumped the reader on the home page, and so did the feed's
// "Update my languages" button, which only ever appears to a reader who HAS
// languages. Three controls, one wrong door, found by the founder on
// 2026-09-10 rather than by anything here.
//
// The gate is right. What was wrong is linking a signed-in reader at a page
// the gate exists to close, so this asserts that nothing outside onboarding
// does it.
describe("links into the onboarding steps", () => {
  const files = [
    "src/components/settings/settings-hub.tsx",
    "src/components/feed/language-prompt-banner.tsx",
    "src/app/(public)/page.tsx",
  ];

  for (const file of files) {
    it(`${file} sends nobody to a step the gate closes`, () => {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      const linked = [...source.matchAll(/href="([^"]+)"/g)]
        .map((match) => match[1])
        .filter((href) => ONBOARDING_PATHS.includes(href));

      expect(linked).toEqual([]);
    });
  }

  it("the settings rows point at pages that exist", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/settings/settings-hub.tsx"),
      "utf8",
    );

    expect(source).toContain('href="/settings/language"');
    expect(source).toContain('href="/settings/interests"');
  });
});
