// Can a suspended reader be told why?
//
// Before this harness existed, they could not — on any client. Suspending an
// account sets user.status AND deletes every session row in the same
// transaction (app/api/admin/users/[id]/status/route.ts), so the /suspended
// page that proxy.ts redirects to is unreachable: the redirect only fires for
// a reader who HAS a session, and suspension is precisely the act of taking
// it away. Signing in again was answered
// `401 {"code":"FAILED_TO_CREATE_SESSION"}` — Better-Auth's generic response
// to a databaseHook returning false, which says nothing about suspension and
// offers no way to appeal.
//
// So the session-create hook throws instead of returning false, and the
// refusal now carries `ACCOUNT_SUSPENDED` and the reason staff recorded.
//
// The risk that change introduces is the only reason this file is a harness
// rather than a unit test: it must not become an oracle. The hook runs at
// SESSION CREATION, which is after the password has been verified, so a
// wrong password on a suspended account must still be answered exactly like a
// wrong password on any other account. Section 2 is that check, and it is the
// one to run first if this ever needs revisiting.
//
// ── HOW TO RUN ────────────────────────────────────────────────────────────
//
// The same throwaway stack as verify-bearer-auth.mjs. NEVER production: it
// signs accounts up and suspends them.
//
//   cd apps/web
//   export DATABASE_URL="postgres://bookween@127.0.0.1:55432/bookween_e2e"
//   export REDIS_URL="redis://127.0.0.1:56379"
//   export BETTER_AUTH_SECRET="throwaway-secret-not-a-real-one-0123456789"
//   export BETTER_AUTH_URL="http://127.0.0.1:3113"
//   export NEXT_PUBLIC_SITE_URL="http://127.0.0.1:3113"
//   pnpm exec next dev --webpack -p 3113 &
//   redis-cli -p 56379 flushall
//   node scripts/verify-suspension-contract.mjs

import { execFileSync } from "node:child_process";
const BASE = process.env.SUSPENSION_BASE ?? "http://127.0.0.1:3113";
const DB = ["-h","127.0.0.1","-p","55432","-U","bookween","-d","bookween_e2e","-tAc"];
const sql = (q) => execFileSync("psql", [...DB, q], { encoding: "utf8" }).trim();
const post = (p, b) => fetch(`${BASE}${p}`, { method:"POST", headers:{ "Content-Type":"application/json", Origin: BASE }, body: JSON.stringify(b) });
const P = "throwaway-password-123";
let bad = 0;
const check = (label, ok, detail="") => { console.log(`  ${ok?"PASS":"FAIL"}  ${label}${detail?"  — "+detail:""}`); if(!ok) bad++; };

sql(`delete from "user" where email like '%@contract.test'`);

// A suspended account, and a healthy one beside it.
for (const e of ["suspended@contract.test", "healthy@contract.test"]) {
  await post("/api/auth/sign-up/email", { email: e, password: P, name: "Reader Two", dateOfBirth: "1990-05-20T00:00:00.000Z", gender: "other" });
  sql(`update "user" set "emailVerified" = true where email = '${e}'`);
}
sql(`update "user" set status='suspended', "statusReason"='Repeated plagiarism after a warning.', "statusChangedAt"=now() where email='suspended@contract.test'`);
sql(`delete from session where "userId" = (select id from "user" where email='suspended@contract.test')`);

console.log("\n1. the suspension reaches the reader who is actually suspended\n");
let r = await post("/api/auth/sign-in/email", { email: "suspended@contract.test", password: P });
let b = await r.json();
check("a correct password on a suspended account is 403 ACCOUNT_SUSPENDED", r.status === 403 && b.code === "ACCOUNT_SUSPENDED", JSON.stringify(b));
check("and carries the reason staff recorded", b.reason === "Repeated plagiarism after a warning.", JSON.stringify(b.reason));

console.log("\n2. and it is NOT an oracle\n");
// The whole risk of this change: anyone who can guess an address must not be
// able to learn that it is suspended without the password.
r = await post("/api/auth/sign-in/email", { email: "suspended@contract.test", password: "wrong-password-entirely" });
b = await r.json();
check("a WRONG password on a suspended account is the ordinary refusal", r.status === 401 && b.code !== "ACCOUNT_SUSPENDED", `HTTP ${r.status} ${JSON.stringify(b)}`);
check("and says nothing about suspension", !JSON.stringify(b).toLowerCase().includes("suspend"), JSON.stringify(b));

r = await post("/api/auth/sign-in/email", { email: "nobody@contract.test", password: P });
b = await r.json();
check("an address with no account is refused the same way", r.status === 401, `HTTP ${r.status} ${JSON.stringify(b)}`);

console.log("\n3. nothing else changed\n");
r = await post("/api/auth/sign-in/email", { email: "healthy@contract.test", password: P });
b = await r.json();
check("a healthy account still signs in", r.status === 200 && typeof b.token === "string", `HTTP ${r.status}`);

const fresh = "fresh@contract.test";
r = await post("/api/auth/sign-up/email", { email: fresh, password: P, name: "Fresh Reader", dateOfBirth: "1990-05-20T00:00:00.000Z", gender: "other" });
b = await r.json();
check("sign-up still creates a session", r.status === 200 && typeof b.token === "string", `HTTP ${r.status}`);

// Reinstating has to work on the very next attempt — the hook reads fresh.
sql(`update "user" set status='active', "statusReason"=null where email='suspended@contract.test'`);
r = await post("/api/auth/sign-in/email", { email: "suspended@contract.test", password: P });
check("reinstating works on the very next attempt", r.status === 200, `HTTP ${r.status}`);

sql(`delete from "user" where email like '%@contract.test'`);
console.log(`\n${bad === 0 ? "ALL CHECKS PASSED" : bad + " CHECK(S) FAILED"}\n`);
process.exit(bad === 0 ? 0 : 1);
