// What a phone has to do before it can show a feed.
//
// The onboarding gate is derived, not stored: lib/onboarding.ts asks "is
// anything still missing" of the profile itself, so a client can compute the
// same answer from one GET /api/user/profile. This drives that claim, and the
// writes each step makes, against a real server.
//
// The question this exists to settle is the one no component file answers:
// what happens to a signed-in reader's API CALLS while they are still
// mid-onboarding. If the feed is refused, onboarding is a wall the app must
// finish before it can show anything; if it is not, the app can let a reader
// read and ask later. The Android navigation is different in each case.
//
// ── HOW TO RUN ────────────────────────────────────────────────────────────
//
// The same throwaway stack as verify-bearer-auth.mjs. NEVER production: it
// signs accounts up and writes profiles.
//
//   cd apps/web
//   export DATABASE_URL="postgres://bookween@127.0.0.1:55432/bookween_e2e"
//   export REDIS_URL="redis://127.0.0.1:56379"
//   export BETTER_AUTH_SECRET="throwaway-secret-not-a-real-one-0123456789"
//   export BETTER_AUTH_URL="http://127.0.0.1:3113"
//   export NEXT_PUBLIC_SITE_URL="http://127.0.0.1:3113"
//   pnpm exec next dev --webpack -p 3113 &
//   redis-cli -p 56379 flushall
//   node scripts/verify-onboarding-contract.mjs

import { execFileSync } from "node:child_process";

const BASE = process.env.ONBOARDING_BASE ?? "http://127.0.0.1:3113";
const DB = ["-h", "127.0.0.1", "-p", "55432", "-U", "bookween", "-d", "bookween_e2e", "-tAc"];
const sql = (q) => execFileSync("psql", [...DB, q], { encoding: "utf8" }).trim();

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`);
  if (!ok) failures += 1;
};
const json = async (res) => { try { return JSON.parse(await res.text()); } catch { return null; } };

const EMAIL = "onboarding@contract.test";
const PASSWORD = "throwaway-password-123";

// The gate, ported exactly from lib/onboarding.ts. The Android client will
// carry the same function; this is here so the harness fails if the rule and
// the server ever disagree.
const firstMissingStep = (p) => {
  if (!p.interests || p.interests.length === 0) return "interests";
  if (!p.languages || p.languages.length === 0) return "language";
  if (!p.countryCode || !p.regionCode) return "location";
  return null;
};

async function main() {
  sql(`delete from "user" where email like '%@contract.test'`);

  const signUp = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: BASE },
    body: JSON.stringify({
      email: EMAIL, password: PASSWORD, name: "Onboarding Reader",
      dateOfBirth: "1990-05-20T00:00:00.000Z", gender: "other",
    }),
  });
  const token = (await json(signUp))?.token;
  sql(`update "user" set "emailVerified" = true where email = '${EMAIL}'`);

  const phone = (path, init = {}) => fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json", Origin: BASE,
      Authorization: `Bearer ${token}`, ...(init.headers ?? {}),
    },
  });
  const patch = (body) => phone("/api/user/profile", { method: "PATCH", body: JSON.stringify(body) });

  console.log("\n1. the app can see for itself what is still missing\n");
  let profile = await json(await phone("/api/user/profile"));
  check("GET /api/user/profile answers a fresh account", profile !== null, JSON.stringify(profile));
  check("with the four fields the gate is derived from",
    ["interests", "languages", "countryCode", "regionCode"].every((k) => k in profile),
    Object.keys(profile ?? {}).join(","));
  check("and they say the first missing step is interests",
    firstMissingStep(profile) === "interests", String(firstMissingStep(profile)));

  console.log("\n2. what an un-onboarded reader's API calls do\n");
  // The answer decides the Android navigation: a wall, or a prompt.
  const feed = await phone("/api/feed/page", { method: "POST", body: JSON.stringify({ offset: 0, excludeIds: [] }) });
  check(`the feed for a reader mid-onboarding: HTTP ${feed.status}`, true);
  check("recorded either way — this is the fact the app is built on, not a pass/fail",
    feed.status === 200 || feed.status === 403 || feed.status === 401,
    `HTTP ${feed.status}`);

  console.log("\n3. the interests step\n");
  const taxonomy = await json(await fetch(`${BASE}/api/taxonomy`, { headers: { Origin: BASE } }));
  const slugs = (taxonomy?.categories ?? []).map((c) => c.slug);
  check("the chips come from /api/taxonomy, unauthenticated", slugs.length > 0, `${slugs.length} categories`);

  const noneChosen = await patch({ interests: [] });
  check(`an empty interests list: HTTP ${noneChosen.status}`, true);

  const tooMany = await patch({ interests: [...slugs, ...slugs, ...slugs].slice(0, 7) });
  const tooManyBody = await json(tooMany);
  check("more than six interests is refused", tooMany.status === 400, `HTTP ${tooMany.status}`);
  check("with a message a screen can show as-is", typeof tooManyBody?.error === "string",
    JSON.stringify(tooManyBody?.error));

  const madeUp = await patch({ interests: ["not-a-real-category"] });
  check("a slug the taxonomy does not have is refused, so the app must send real ones",
    madeUp.status === 400, `HTTP ${madeUp.status}`);

  const chosen = await patch({ interests: slugs.slice(0, 2) });
  check("two real interests are accepted", chosen.ok, `HTTP ${chosen.status}`);
  profile = await json(await phone("/api/user/profile"));
  check("and come back on the next read", (profile?.interests ?? []).length === 2,
    JSON.stringify(profile?.interests));
  check("the next missing step is now language", firstMissingStep(profile) === "language");

  console.log("\n4. the language step\n");
  const badLanguage = await patch({ languages: ["klingon"] });
  check("an unknown language id is refused", badLanguage.status === 400, `HTTP ${badLanguage.status}`);
  const languages = await patch({ languages: ["bengali", "english"] });
  check("bengali and english are accepted", languages.ok, `HTTP ${languages.status}`);
  profile = await json(await phone("/api/user/profile"));
  check("the next missing step is now location", firstMissingStep(profile) === "location");

  console.log("\n5. the location step\n");
  // The pair rule. An app that sends the country as soon as it is picked —
  // the obvious thing to do with two dropdowns — gets a 400 and no clue why
  // unless it is expecting this.
  const countryOnly = await patch({ countryCode: "BD" });
  const countryOnlyBody = await json(countryOnly);
  check("a country without a region is refused", countryOnly.status === 400, `HTTP ${countryOnly.status}`);
  check("with the reason stated plainly", typeof countryOnlyBody?.error === "string",
    JSON.stringify(countryOnlyBody?.error));
  const regionOnly = await patch({ regionCode: "C" });
  check("and a region without a country likewise", regionOnly.status === 400, `HTTP ${regionOnly.status}`);

  const countries = await json(await fetch(`${BASE}/api/geo/countries`, { headers: { Origin: BASE } }));
  check("the country list is reachable without a session", Array.isArray(countries?.countries),
    `${countries?.countries?.length} countries`);
  const regions = await json(await fetch(`${BASE}/api/geo/regions?country=BD`, { headers: { Origin: BASE } }));
  const region = regions?.regions?.[0];
  check("and so are one country's regions", Boolean(region), JSON.stringify(region));

  const mismatched = await patch({ countryCode: "BD", regionCode: "ZZ" });
  check("a region that is not in that country is refused",
    mismatched.status === 400, `HTTP ${mismatched.status}`);

  const located = await patch({ countryCode: "BD", regionCode: region.code });
  check("the pair, together, is accepted", located.ok, `HTTP ${located.status}`);

  profile = await json(await phone("/api/user/profile"));
  check("and nothing is missing any more", firstMissingStep(profile) === null,
    JSON.stringify({ i: profile?.interests?.length, l: profile?.languages?.length, c: profile?.countryCode, r: profile?.regionCode }));

  console.log("\n6. and now the app is a normal signed-in app\n");
  const feedAfter = await phone("/api/feed/page", { method: "POST", body: JSON.stringify({ offset: 0, excludeIds: [] }) });
  check("the feed answers a fully onboarded reader", feedAfter.ok, `HTTP ${feedAfter.status}`);

  // Each step writes only its own field, which is what lets three separate
  // screens share one endpoint without any of them resending the others.
  check("each step wrote only its own field — interests survived the location write",
    (profile?.interests ?? []).length === 2 && (profile?.languages ?? []).length === 2);

  sql(`delete from "user" where email like '%@contract.test'`);
  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((error) => { console.error("harness error:", error.message); process.exit(2); });
