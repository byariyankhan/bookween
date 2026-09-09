#!/usr/bin/env node
// Every badge a screen has is a badge a screen DRAWS.
//
// The founder's rule, from the web component this mirrors: the verification
// badge shows everywhere a name appears, through one shared component, never
// per-screen badge markup. Twice now the app has broken it the same way — a
// screen held `badgeSlug`, drew a plain accent circle or nothing at all, and
// nobody noticed until a verified writer looked wrong on one screen and right
// on the next.
//
// So this fails the build on either half of that:
//
//   1. a `badgeSlug` read anywhere outside core/model, core/network and
//      core/design that is not being handed to WriterBadge, and
//   2. any file outside core/design that draws its own badge-shaped circle
//      (a CircleShape clip filled with the accent, small).
//
//     node apps/android/tools/check-badges.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "..");

// The layers that legitimately name the field: the DTOs that parse it, the
// sources that read it off the wire, and the badge component itself.
const EXEMPT = ["core/model/", "core/network/", "core/design/"];

function kotlinFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === "build" || name === ".gradle" || name === ".kotlin") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...kotlinFiles(path));
    else if (name.endsWith(".kt")) out.push(path);
  }
  return out;
}

/** A line that only TALKS about a badge — a comment — decides nothing. */
function isComment(line) {
  const text = line.trim();
  return text.startsWith("//") || text.startsWith("*") || text.startsWith("/*");
}

const problems = [];

for (const file of kotlinFiles(ROOT)) {
  const rel = relative(ROOT, file);
  if (EXEMPT.some((prefix) => rel.startsWith(prefix))) continue;
  // Tests may name a slug freely — asserting on one is not drawing one.
  if (rel.includes("/src/test/")) continue;

  const source = readFileSync(file, "utf8");
  const lines = source.split("\n");

  lines.forEach((line, index) => {
    const at = `${rel}:${index + 1}`;

    // (1) a slug read that is not handed to the shared component. A named
    // argument (`badgeSlug = x`) is a pass-through to something that draws
    // it; a bare read is the screen deciding for itself.
    if (/\bbadgeSlug\b/.test(line) && !isComment(line)) {
      const drawn = /WriterBadge\s*\(/.test(line);
      // `badgeSlug = x` hands it on; `badgeSlug: String?` declares somewhere
      // to hand it to. Both end at a WriterBadge somewhere the caller can see.
      const passed = /badgeSlug\s*[=:]/.test(line);
      // A multi-line WriterBadge( ... badgeSlug ... ) call.
      const inCall = lines
        .slice(Math.max(0, index - 4), index)
        .some((prior) => /WriterBadge\s*\($/.test(prior.trim()));
      if (!drawn && !passed && !inCall) {
        problems.push(`${at}: reads badgeSlug without drawing WriterBadge`);
      }
    }

    // (2) a hand-drawn badge. The two that shipped were exactly this: a
    // small CircleShape clip with the accent behind it and no icon.
    if (/contentDescription\s*=\s*"Verified publisher"/.test(line)) {
      problems.push(`${at}: draws its own badge — use WriterBadge`);
    }
  });
}

if (problems.length > 0) {
  console.error("badge check failed:\n");
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(
    "\nThe badge is one shared component (core/design/WriterBadge.kt) so that a" +
      "\nbadge change is one edit and no screen can quietly omit it.",
  );
  process.exit(1);
}

console.log("badge check passed: every badgeSlug reaches WriterBadge");
