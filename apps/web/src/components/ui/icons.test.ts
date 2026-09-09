import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// One grid, or the set stops being a set.
//
// Every icon here is drawn on 0 0 24 24 with its artwork painting 18 of
// those units, so that dropping any of them into the same CSS box gives the
// same optical size. The ones that came with their own box did not: rendered
// at 20px, HelpCircle and LogOut painted 20.0 against the set's median of
// 15.0 — a third larger, in a menu column where twelve neighbours sat side
// by side with them, which is the "big and small" the founder reported on
// 2026-09-09. Four others had already been fixed the same way.
//
// The fix is a `<g transform>` inside a standard box rather than a redraw:
// the artwork is untouched, only the window onto it changes. This test
// guards the window. It cannot measure painted pixels — that needs a browser
// and CI has none — but every failure so far entered the same way, as an
// icon carrying a viewBox of its own, and a viewBox is text this can read.
describe("the icon set", () => {
  const source = readFileSync(
    join(process.cwd(), "src", "components", "ui", "icons.tsx"),
    "utf8",
  );

  it("draws every icon on the same 24x24 grid", () => {
    const offGrid = [...source.matchAll(/viewBox="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((viewBox) => viewBox !== "0 0 24 24");

    expect(offGrid).toEqual([]);
  });

  it("has no way to declare a viewBox of one's own", () => {
    // `filledBase(viewBox, props)` was that way, and it was deleted with the
    // last two icons that used it. Bringing it back is how this comes undone.
    expect(source).not.toMatch(/viewBox:\s*viewBox/);
    expect(source).not.toContain("filledBase");
  });
});
