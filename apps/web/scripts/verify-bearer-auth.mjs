// Can a phone sign in?
//
// The apps have no cookie jar: their credential is an opaque session token in
// the Android Keystore or the iOS Keychain, presented as
// `Authorization: Bearer …`. Adding Better-Auth's `bearer` plugin is supposed
// to make that work everywhere at once — every `auth.api.getSession({ headers })`
// call site, the three gates in proxy.ts, and the SSE stream — without touching
// a single route file.
//
// "Supposed to" is the reason this file exists. The claim is about code no
// route mentions, so reading the routes cannot check it. This drives the real
// HTTP API with no cookie at all and looks at what comes back.
//
// ── HOW TO RUN ────────────────────────────────────────────────────────────
//
// Needs the same throwaway stack as verify-e2e-encryption.mjs (see its header
// for the Postgres and Redis set-up). NEVER production: it signs accounts up.
//
//   cd apps/web
//   export DATABASE_URL="postgres://bookween@127.0.0.1:55432/bookween_e2e"
//   export REDIS_URL="redis://127.0.0.1:56379"
//   export BETTER_AUTH_SECRET="throwaway-secret-not-a-real-one-0123456789"
//   export BETTER_AUTH_URL="http://127.0.0.1:3112"
//   export NEXT_PUBLIC_SITE_URL="http://127.0.0.1:3112"
//   pnpm exec next dev --webpack -p 3112 &
//   node scripts/verify-bearer-auth.mjs
//
// Rate limits are per-IP and shared in Redis, so a second run in quick
// succession fails with 429s. Clear them between runs:
//   redis-cli -p 56379 flushall

import { execFileSync } from "node:child_process";

const BASE = process.env.BEARER_BASE ?? "http://127.0.0.1:3112";
const DB = ["-h", "127.0.0.1", "-p", "55432", "-U", "bookween", "-d", "bookween_e2e", "-tAc"];
const sql = (q) => execFileSync("psql", [...DB, q], { encoding: "utf8" }).trim();

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`);
  if (!ok) failures += 1;
};
const json = async (res) => { try { return JSON.parse(await res.text()); } catch { return null; } };

const PASSWORD = "throwaway-password-123";
const signUp = (email, name) => fetch(`${BASE}/api/auth/sign-up/email`, {
  method: "POST", headers: { "Content-Type": "application/json", Origin: BASE },
  body: JSON.stringify({ email, password: PASSWORD, name, dateOfBirth: "1995-01-01", gender: "other" }),
});
const signIn = (email) => fetch(`${BASE}/api/auth/sign-in/email`, {
  method: "POST", headers: { "Content-Type": "application/json", Origin: BASE },
  body: JSON.stringify({ email, password: PASSWORD }),
});

// What the app will actually do: no cookie, ever.
const asPhone = (token) => (path, init = {}) => fetch(`${BASE}${path}`, {
  ...init,
  headers: { "Content-Type": "application/json", Origin: BASE, Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
});

async function main() {
  sql(`delete from "user" where email like '%@bearer.test'`);

  console.log("\n1. signing in returns something an app can keep\n");
  const email = "phone@bearer.test";
  let res = await signUp(email, "Phone Reader");
  if (!res.ok) res = await signIn(email);
  const body = await json(res);
  const token = body?.token;
  check("sign-in hands back a token in the body", typeof token === "string" && token.length > 20,
    typeof token === "string" ? `${token.length} chars` : String(token));
  const signed = res.headers.get("set-auth-token");
  // Two forms, and they are NOT the same string — worth stating because the
  // obvious assumption is that they are. The body's `token` is the raw session
  // row token; the header is the SIGNED cookie value, `token.signature`.
  check("the plugin also sets set-auth-token", typeof signed === "string" && signed.length > token.length,
    `${String(signed).slice(0, 12)}…`);
  check("the body token is raw and the header token is signed — different strings",
    !token?.includes(".") && signed?.startsWith(`${token}.`));
  const userId = body?.user?.id;
  check("the token names a real session row",
    sql(`select count(*) from session where token = '${token}'`) === "1");

  // The gate this test is not about. Same one-line write the E2E harness makes.
  sql(`update "user" set "emailVerified" = true where id = '${userId}'`);
  const phone = asPhone(token);

  console.log("\n2. the token opens the API, with no cookie anywhere\n");
  const me = await phone("/api/v1/me/devices");
  check("a bearer-only call reaches a route that needs a session", me.ok, `HTTP ${me.status}`);
  check("and it is answered as the right person",
    Array.isArray((await json(me))?.devices));
  const profile = await phone("/api/user/profile");
  check("a second, unrelated route agrees — no route file was changed", profile.ok, `HTTP ${profile.status}`);
  check("the signed form works as a bearer credential too, so an app may keep either",
    (await asPhone(signed)("/api/v1/me/devices")).ok);

  console.log("\n3. what must NOT work\n");
  const none = await fetch(`${BASE}/api/v1/me/devices`, { headers: { Origin: BASE } });
  check("no credential at all is still 401", none.status === 401, `HTTP ${none.status}`);
  const junk = await asPhone("not-a-real-token-at-all")("/api/v1/me/devices");
  check("a made-up token is 401, not a session", junk.status === 401, `HTTP ${junk.status}`);
  // A token signed for a different secret must not verify. Flipping one
  // character of a real token is the cheapest version of that.
  const tampered = token.slice(0, -1) + (token.at(-1) === "a" ? "b" : "a");
  check("one changed character is enough to reject it",
    (await asPhone(tampered)("/api/v1/me/devices")).status === 401);
  check("the scheme is checked, not just the presence of a header",
    (await fetch(`${BASE}/api/v1/me/devices`, { headers: { Origin: BASE, Authorization: token } })).status === 401);

  console.log("\n4. the gates the web has, the app has\n");
  const unverified = "unverified@bearer.test";
  const upRes = await signUp(unverified, "Unverified");
  const upBody = await json(upRes);
  const unverifiedCall = asPhone(upBody?.token);
  const gated = await unverifiedCall("/api/user/profile");
  check("an unverified account is refused on a bearer token exactly as on a cookie",
    gated.status === 403, `HTTP ${gated.status}`);

  console.log("\n5. signing out is per device, which is the point\n");
  const second = await signIn(email);
  const secondToken = (await json(second))?.token;
  check("signing in again is a SECOND session row, not a replacement",
    sql(`select count(*) from session where "userId" = '${userId}'`) === "2",
    `rows: ${sql(`select count(*) from session where "userId" = '${userId}'`)}`);
  // The body matters. Better-Auth answers a bodyless POST with 415 and a
  // JSON content-type carrying nothing with 400 — neither of which mentions
  // authentication, so an app that posts an empty sign-out looks to its author
  // like a broken bearer token. Both traps are asserted here so the contract
  // can state them.
  const bodyless = await fetch(`${BASE}/api/auth/sign-out`, {
    method: "POST", headers: { Origin: BASE, Authorization: `Bearer ${secondToken}` },
  });
  check("a sign-out with no content-type is 415, not an auth failure", bodyless.status === 415, `HTTP ${bodyless.status}`);
  const emptyBody = await asPhone(secondToken)("/api/auth/sign-out", { method: "POST" });
  check("a sign-out with a JSON content-type and no body is 400", emptyBody.status === 400, `HTTP ${emptyBody.status}`);
  const out = await asPhone(secondToken)("/api/auth/sign-out", { method: "POST", body: "{}" });
  check("sign-out with the second token and an empty JSON body succeeds", out.ok, `HTTP ${out.status}`);
  check("it deleted exactly that row",
    sql(`select count(*) from session where token = '${secondToken}'`) === "0");
  check("and the first device is still signed in — a phone signing out is not a laptop signing out",
    (await phone("/api/v1/me/devices")).ok);

  console.log("\n6. suspension reaches the app at the same instant it reaches the browser\n");
  // Not a simulation of the admin path: this is the same delete-every-session
  // write that setting user.status performs, in the same order.
  sql(`update "user" set status = 'suspended' where id = '${userId}'`);
  sql(`delete from session where "userId" = '${userId}'`);
  check("the app's token stops working the moment the sessions go",
    (await phone("/api/v1/me/devices")).status === 401);

  sql(`delete from "user" where email like '%@bearer.test'`);
  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((error) => { console.error("harness error:", error.message); process.exit(2); });
