// Can a phone verify an email and reset a password?
//
// verify-bearer-auth.mjs proves the credential works. This proves the flows
// that PRODUCE one: the seven-digit code at sign-up, the resend, the three
// attempts, and the password reset — every claim the Android client's
// HttpAuthSource is built on.
//
// It exists because MockWebServer cannot check any of it. A unit test asserts
// the client sends `type: "email-verification"`; only a real Better-Auth can
// say whether that is the string it wants. The failures this catches are the
// silent ones: a body key the plugin ignores, a status code the client reads
// as the wrong state, a code consumed by a check that was meant to be
// read-only.
//
// ── HOW TO RUN ────────────────────────────────────────────────────────────
//
// The same throwaway stack as verify-bearer-auth.mjs. NEVER production: it
// signs accounts up, resets passwords and deletes rows.
//
//   cd apps/web
//   export DATABASE_URL="postgres://bookween@127.0.0.1:55432/bookween_e2e"
//   export REDIS_URL="redis://127.0.0.1:56379"
//   export BETTER_AUTH_SECRET="throwaway-secret-not-a-real-one-0123456789"
//   export BETTER_AUTH_URL="http://127.0.0.1:3113"
//   export NEXT_PUBLIC_SITE_URL="http://127.0.0.1:3113"
//   pnpm exec next dev --webpack -p 3113 &
//   redis-cli -p 56379 flushall
//   node scripts/verify-otp-contract.mjs
//
// Rate limits are per-IP and shared in Redis, so flush between runs.

import { execFileSync } from "node:child_process";

const BASE = process.env.OTP_BASE ?? "http://127.0.0.1:3113";
const DB = ["-h", "127.0.0.1", "-p", "55432", "-U", "bookween", "-d", "bookween_e2e", "-tAc"];
const sql = (q) => execFileSync("psql", [...DB, q], { encoding: "utf8" }).trim();

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`);
  if (!ok) failures += 1;
};
const json = async (res) => { try { return JSON.parse(await res.text()); } catch { return null; } };

const post = (path, body, token) => fetch(`${BASE}${path}`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Origin: BASE,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  },
  body: JSON.stringify(body),
});

// The client's own rule for telling a code that can be retyped from one that
// cannot. Both halves of it: HttpAuthSource reads Better-Auth's machine
// `code` and falls back to the prose, and the web's email-otp-form.tsx reads
// only the prose. If either drifts, this harness is where it shows up rather
// than in a reader's hands.
const DEAD_CODES = new Set(["TOO_MANY_ATTEMPTS", "OTP_EXPIRED"]);
const DEAD_MESSAGE = /expired|too many|attempts/i;
const isDead = (body) => DEAD_CODES.has(body?.code) || DEAD_MESSAGE.test(body?.message ?? "");

const EMAIL = "otp@contract.test";
const RESET_EMAIL = "reset@contract.test";
const PASSWORD = "throwaway-password-123";
const NEW_PASSWORD = "throwaway-password-456";

const codeFor = (kind, email) => {
  const row = sql(
    `select value from verification where identifier = '${kind}-otp-${email}' order by "createdAt" desc limit 1`,
  );
  return row ? row.split(":")[0] : null;
};

async function main() {
  sql(`delete from "user" where email like '%@contract.test'`);
  sql(`delete from verification where identifier like '%@contract.test'`);

  console.log("\n1. signing up sends a code without being asked\n");
  const signUp = await post("/api/auth/sign-up/email", {
    email: EMAIL, password: PASSWORD, name: "আরিয়ান খান",
    dateOfBirth: "1990-05-20T00:00:00.000Z", gender: "male",
  });
  const signUpBody = await json(signUp);
  check("sign-up succeeds", signUp.ok, `HTTP ${signUp.status}`);
  const token = signUpBody?.token;
  check("and hands back a session immediately, before any code is entered", typeof token === "string");
  check("whose user is NOT verified yet", signUpBody?.user?.emailVerified === false,
    String(signUpBody?.user?.emailVerified));
  // A Bengali name has to survive the round trip, since that is the audience.
  check("the Bengali name is stored as itself", signUpBody?.user?.name === "আরিয়ান খান",
    JSON.stringify(signUpBody?.user?.name));

  const first = codeFor("email-verification", EMAIL);
  check("a verification code exists with no send-otp call at all", Boolean(first), String(first));
  check("and it is SEVEN digits, not the plugin's default six", /^\d{7}$/.test(first ?? ""), String(first));

  console.log("\n2. get-session works for an unverified reader\n");
  // The app calls this at every launch to decide what to show. If the
  // verification gate reached it, a reader who has signed up and closed the
  // app could never get back to the code screen.
  const session = await fetch(`${BASE}/api/auth/get-session`, {
    headers: { Origin: BASE, Authorization: `Bearer ${token}` },
  });
  const sessionBody = await json(session);
  check("get-session answers 200 on a bearer token from an unverified account",
    session.ok, `HTTP ${session.status}`);
  check("and says the email is not verified, rather than refusing",
    sessionBody?.user?.emailVerified === false);
  const noAuth = await fetch(`${BASE}/api/auth/get-session`, { headers: { Origin: BASE } });
  const noAuthText = await noAuth.text();
  check("with no credential it is 200 and a null body, not a 401",
    noAuth.status === 200 && (noAuthText.trim() === "null" || noAuthText.trim() === ""),
    `HTTP ${noAuth.status} body=${JSON.stringify(noAuthText.slice(0, 20))}`);

  console.log("\n3. a wrong code and a dead code are different answers\n");
  const wrong = await post("/api/auth/email-otp/verify-email", { email: EMAIL, otp: "0000000" });
  const wrongBody = await json(wrong);
  check("a wrong code is refused", wrong.status === 400, `HTTP ${wrong.status}`);
  check("as INVALID_OTP, which is not a dead code — the screen offers another try",
    wrongBody?.code === "INVALID_OTP" && !isDead(wrongBody), JSON.stringify(wrongBody));
  check("and the code survives, so the reader can still use the real one",
    codeFor("email-verification", EMAIL) === first);

  // allowedAttempts: 3 means three wrong tries are ALLOWED. The FOURTH is the
  // one refused, and it is the one that discards the stored code. Getting
  // this off by one is how a screen ends up telling a reader they have run
  // out while the server still has their code — or the reverse.
  await post("/api/auth/email-otp/verify-email", { email: EMAIL, otp: "0000000" });
  const third = await json(await post("/api/auth/email-otp/verify-email", { email: EMAIL, otp: "0000000" }));
  check("the THIRD wrong try is still only invalid — three tries are allowed, not two",
    third?.code === "INVALID_OTP" && !isDead(third), JSON.stringify(third));
  check("and the code is still there after three",
    codeFor("email-verification", EMAIL) === first);

  const fourth = await post("/api/auth/email-otp/verify-email", { email: EMAIL, otp: "0000000" });
  const fourthBody = await json(fourth);
  check("the FOURTH is refused as exhausted", isDead(fourthBody), JSON.stringify(fourthBody));
  check("and it is a 403, not a 400 — a client keying on the status alone would miss it",
    fourth.status === 403, `HTTP ${fourth.status}`);
  check("and the stored code really is gone now",
    codeFor("email-verification", EMAIL) === null,
    String(codeFor("email-verification", EMAIL)));

  // The trap. With no stored code left there is nothing to be "too many
  // attempts" about, so the server answers a plain INVALID_OTP again — which
  // a screen that re-reads each answer from scratch would show as "wrong
  // code, try again", forever, against a code that no longer exists. The
  // screen must remember it already saw the dead answer.
  const fifthBody = await json(await post("/api/auth/email-otp/verify-email", { email: EMAIL, otp: "0000000" }));
  check("a FIFTH try reads as merely invalid again, so the screen must remember, not re-read",
    fifthBody?.code === "INVALID_OTP" && !isDead(fifthBody), JSON.stringify(fifthBody));

  // Expiry is the other way a code dies, and it has its own name.
  const expiring = await post("/api/auth/email-otp/send-verification-otp", {
    email: EMAIL, type: "email-verification",
  });
  check("a fresh code can be requested after the old one died", expiring.ok, `HTTP ${expiring.status}`);
  const aged = codeFor("email-verification", EMAIL);
  sql(`update verification set "expiresAt" = now() - interval '1 minute' where identifier = 'email-verification-otp-${EMAIL}'`);
  const expired = await json(await post("/api/auth/email-otp/verify-email", { email: EMAIL, otp: aged }));
  check("the RIGHT code, past its five minutes, is OTP_EXPIRED",
    expired?.code === "OTP_EXPIRED" && isDead(expired), JSON.stringify(expired));

  console.log("\n4. resending gives a new code, and verifying keeps the session\n");
  const resend = await post("/api/auth/email-otp/send-verification-otp", {
    email: EMAIL, type: "email-verification",
  });
  check("send-verification-otp with type email-verification succeeds", resend.ok, `HTTP ${resend.status}`);
  const second = codeFor("email-verification", EMAIL);
  check("a fresh code is issued", /^\d{7}$/.test(second ?? "") && second !== first, String(second));

  const verified = await post("/api/auth/email-otp/verify-email", { email: EMAIL, otp: second });
  check("the fresh code verifies", verified.ok, `HTTP ${verified.status}`);
  check("the user row is now verified",
    sql(`select "emailVerified" from "user" where email = '${EMAIL}'`) === "t");

  // The one the app's refresh() depends on: verification changes the USER,
  // not the session, so the token a reader signed up with must still work.
  const after = await fetch(`${BASE}/api/auth/get-session`, {
    headers: { Origin: BASE, Authorization: `Bearer ${token}` },
  });
  const afterBody = await json(after);
  check("the ORIGINAL token still works after verifying — no re-sign-in", after.ok, `HTTP ${after.status}`);
  check("and now reports the email as verified", afterBody?.user?.emailVerified === true);
  const gated = await fetch(`${BASE}/api/user/profile`, {
    headers: { Origin: BASE, Authorization: `Bearer ${token}` },
  });
  check("and the API that was 403 before now answers", gated.ok, `HTTP ${gated.status}`);

  console.log("\n5. the password reset, end to end\n");
  const resetUp = await post("/api/auth/sign-up/email", {
    email: RESET_EMAIL, password: PASSWORD, name: "Reset Reader",
    dateOfBirth: "1990-05-20T00:00:00.000Z", gender: "other",
  });
  const resetToken = (await json(resetUp))?.token;
  sql(`update "user" set "emailVerified" = true where email = '${RESET_EMAIL}'`);

  // Before the happy path: a reset asked for an address with no account
  // answers 200, exactly as for one with an account. That is deliberate — it
  // is what stops the form being an account-existence oracle — and it means
  // the app must go on to the code screen for an unknown email too. An app
  // that said "no such account" here would leak what the web hides.
  const unknown = await post("/api/auth/forget-password/email-otp", { email: "nobody@contract.test" });
  check("a reset for an address with no account is answered 200 like any other",
    unknown.ok, `HTTP ${unknown.status}`);
  check("and issues no code, so the screen that follows simply never accepts one",
    codeFor("forget-password", "nobody@contract.test") === null);

  const asked = await post("/api/auth/forget-password/email-otp", { email: RESET_EMAIL });
  check("forget-password/email-otp succeeds", asked.ok, `HTTP ${asked.status}`);
  const resetCode = codeFor("forget-password", RESET_EMAIL);
  check("and issues a forget-password code, which is a DIFFERENT identifier from verification",
    /^\d{7}$/.test(resetCode ?? ""), String(resetCode));

  const checked = await post("/api/auth/email-otp/check-verification-otp", {
    email: RESET_EMAIL, otp: resetCode, type: "forget-password",
  });
  check("check-verification-otp accepts it with type forget-password", checked.ok, `HTTP ${checked.status}`);
  // The reset screen checks the code on one step and uses it on the next. If
  // checking consumed it, the second step could never succeed.
  check("and checking does not consume it",
    codeFor("forget-password", RESET_EMAIL) === resetCode);

  const wrongType = await post("/api/auth/email-otp/check-verification-otp", {
    email: RESET_EMAIL, otp: resetCode, type: "email-verification",
  });
  check("the same code under the wrong type is refused — the type is load-bearing",
    !wrongType.ok, `HTTP ${wrongType.status}`);

  const reset = await post("/api/auth/email-otp/reset-password", {
    email: RESET_EMAIL, otp: resetCode, password: NEW_PASSWORD,
  });
  check("reset-password succeeds", reset.ok, `HTTP ${reset.status}`);

  const oldPassword = await post("/api/auth/sign-in/email", { email: RESET_EMAIL, password: PASSWORD });
  check("the old password no longer signs in", !oldPassword.ok, `HTTP ${oldPassword.status}`);
  const newPassword = await post("/api/auth/sign-in/email", { email: RESET_EMAIL, password: NEW_PASSWORD });
  check("the new one does", newPassword.ok, `HTTP ${newPassword.status}`);

  // revokeSessionsOnPasswordReset: true. The app must notice, which it does by
  // getting a 401 and wiping — but only if this is actually true.
  const oldSession = await fetch(`${BASE}/api/user/profile`, {
    headers: { Origin: BASE, Authorization: `Bearer ${resetToken}` },
  });
  check("and every session held before the reset is dead, including this device's",
    oldSession.status === 401, `HTTP ${oldSession.status}`);

  sql(`delete from "user" where email like '%@contract.test'`);
  sql(`delete from verification where identifier like '%@contract.test'`);
  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((error) => { console.error("harness error:", error.message); process.exit(2); });
