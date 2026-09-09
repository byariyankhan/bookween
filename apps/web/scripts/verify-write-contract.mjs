// Can a phone write an article?
//
// Two of the three answers were no until this ran. /write/[id] and /drafts are
// server components that read Postgres directly, so the draft route exported
// PUT and nothing else: a native editor could CREATE a draft and
// blind-overwrite it, but never reopen one and never list them. That is not an
// editor, it is a one-way writing box — and a writer who closed the app lost
// everything they had not memorised the id of.
//
// GET /api/articles/[id]/draft and GET /api/drafts close it. This drives them,
// and drives the gate that decides whether an editor may be opened at all.
//
// ── HOW TO RUN ────────────────────────────────────────────────────────────
//
// The same throwaway stack as verify-bearer-auth.mjs. NEVER production.
//
//   cd apps/web
//   ...the exports from verify-otp-contract.mjs's header...
//   pnpm exec next dev --webpack -p 3113 &
//   redis-cli -p 56379 flushall
//   node scripts/verify-write-contract.mjs

import { execFileSync } from "node:child_process";

const BASE = process.env.WRITE_BASE ?? "http://127.0.0.1:3113";
const DB = ["-h", "127.0.0.1", "-p", "55432", "-U", "bookween", "-d", "bookween_e2e", "-tAc"];
const sql = (q) => execFileSync("psql", [...DB, q], { encoding: "utf8" }).trim();

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`);
  if (!ok) failures += 1;
};
const json = async (res) => { try { return JSON.parse(await res.text()); } catch { return null; } };
const P = "throwaway-password-123";

const signUp = (email, name) => fetch(`${BASE}/api/auth/sign-up/email`, {
  method: "POST", headers: { "Content-Type": "application/json", Origin: BASE },
  body: JSON.stringify({ email, password: P, name, dateOfBirth: "1990-05-20T00:00:00.000Z", gender: "other" }),
});

const DRAFT_ID = "01930000-0000-7000-8000-000000000001";
const OTHER_ID = "01930000-0000-7000-8000-000000000002";

async function main() {
  sql(`delete from post where id in ('${DRAFT_ID}','${OTHER_ID}')`);
  sql(`delete from "user" where email like '%@write.test'`);

  const writer = await json(await signUp("writer@write.test", "আরিয়ান খান"));
  const reader = await json(await signUp("reader@write.test", "Plain Reader"));
  for (const e of ["writer@write.test", "reader@write.test"]) {
    sql(`update "user" set "emailVerified" = true where email = '${e}'`);
  }
  const slug = sql(`select slug from "verificationCategory" limit 1`);
  sql(`update profile set "verifiedCategory" = '${slug}' where "userId" = '${writer.user.id}'`);

  const asWriter = (path, init = {}) => fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json", Origin: BASE,
      Authorization: `Bearer ${writer.token}`, ...(init.headers ?? {}),
    },
  });
  const asReader = (path, init = {}) => fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json", Origin: BASE,
      Authorization: `Bearer ${reader.token}`, ...(init.headers ?? {}),
    },
  });

  console.log("\n1. the gate that decides whether an editor opens at all\n");
  let res = await asWriter("/api/verification/applications/me");
  let body = await json(res);
  check("a verified writer's gate read succeeds", res.ok, `HTTP ${res.status}`);
  check("and carries verifiedCategory, which is the whole decision",
    body?.verifiedCategory === slug, JSON.stringify(body?.verifiedCategory));

  body = await json(await asReader("/api/verification/applications/me"));
  check("an unverified reader has no verifiedCategory",
    !body?.verifiedCategory, JSON.stringify(body?.verifiedCategory));
  check("and no application either, which is the sheet's case",
    body?.application === null || body?.application === undefined, JSON.stringify(body?.application));

  console.log("\n2. a draft is created by its FIRST save, on a client-minted id\n");
  const doc = {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "নদীর কথা বলি।" }] }],
  };
  res = await asWriter(`/api/articles/${DRAFT_ID}/draft`, {
    method: "PUT",
    body: JSON.stringify({ title: "একটি নদীর গল্প", content: doc }),
  });
  body = await json(res);
  check("the first PUT creates the row", res.ok, `HTTP ${res.status}`);
  check("and answers with the instant it saved at",
    typeof body?.savedAt === "string" && !Number.isNaN(Date.parse(body.savedAt)), String(body?.savedAt));
  check("the row really exists", sql(`select count(*) from post where id = '${DRAFT_ID}'`) === "1");

  console.log("\n3. and can now be REOPENED, which is what was missing\n");
  res = await asWriter(`/api/articles/${DRAFT_ID}/draft`);
  body = await json(res);
  check("GET answers", res.ok, `HTTP ${res.status}`);
  check("with the Bengali title intact", body?.title === "একটি নদীর গল্প", JSON.stringify(body?.title));
  check("and the document as stored, not a rendering of it",
    body?.content?.content?.[0]?.content?.[0]?.text === "নদীর কথা বলি।",
    JSON.stringify(body?.content).slice(0, 90));
  check("visibility defaults to public", body?.visibility === "public", String(body?.visibility));
  check("updatedAt is an ISO instant", typeof body?.updatedAt === "string" && !Number.isNaN(Date.parse(body.updatedAt)));

  console.log("\n4. the partial update the editor depends on\n");
  // The bug the founder reported: a screen that sends only its own fields must
  // not blank the ones it does not own.
  await asWriter(`/api/articles/${DRAFT_ID}/draft`, {
    method: "PUT",
    body: JSON.stringify({ language: "bengali" }),
  });
  body = await json(await asWriter(`/api/articles/${DRAFT_ID}/draft`));
  check("a save of one field leaves the title alone", body?.title === "একটি নদীর গল্প", JSON.stringify(body?.title));
  check("and the content alone",
    body?.content?.content?.[0]?.content?.[0]?.text === "নদীর কথা বলি।");
  check("while writing the field it did send", body?.language === "bengali", String(body?.language));

  console.log("\n5. the drafts list\n");
  res = await asWriter("/api/drafts");
  body = await json(res);
  check("answers", res.ok, `HTTP ${res.status}`);
  check("with this draft in it", body?.drafts?.some((d) => d.id === DRAFT_ID), `${body?.drafts?.length} drafts`);
  const mine = body?.drafts?.find((d) => d.id === DRAFT_ID);
  check("carrying the raw title, not a placeholder", mine?.title === "একটি নদীর গল্প", JSON.stringify(mine?.title));
  check("and the instant, not a formatted date",
    typeof mine?.updatedAt === "string" && !Number.isNaN(Date.parse(mine.updatedAt)), String(mine?.updatedAt));

  // Session-gated, not writer-gated — an account whose verification was
  // withdrawn can still see what it wrote.
  res = await asReader("/api/drafts");
  check("a reader with no verification can still list their own drafts", res.ok, `HTTP ${res.status}`);
  check("and sees none of the writer's", (await json(res))?.drafts?.length === 0);

  console.log("\n6. and cannot read anyone else's\n");
  res = await asReader(`/api/articles/${DRAFT_ID}/draft`);
  // A reader is not a writer, so the gate refuses before ownership is reached.
  check("a non-writer is refused", !res.ok, `HTTP ${res.status}`);

  // A second writer, to test ownership rather than the gate.
  const other = await json(await signUp("other@write.test", "Other Writer"));
  sql(`update "user" set "emailVerified" = true where email = 'other@write.test'`);
  sql(`update profile set "verifiedCategory" = '${slug}' where "userId" = '${other.user.id}'`);
  res = await fetch(`${BASE}/api/articles/${DRAFT_ID}/draft`, {
    headers: { Origin: BASE, Authorization: `Bearer ${other.token}` },
  });
  check("another WRITER gets 404, not 403 — whether a draft exists is not theirs to learn",
    res.status === 404, `HTTP ${res.status}`);

  console.log("\n7. a published article is not a draft\n");
  sql(`update post set "publishedAt" = now() where id = '${DRAFT_ID}'`);
  res = await asWriter(`/api/articles/${DRAFT_ID}/draft`);
  check("reopening a published post is 404", res.status === 404, `HTTP ${res.status}`);
  body = await json(await asWriter("/api/drafts"));
  check("and it leaves the drafts list", !body?.drafts?.some((d) => d.id === DRAFT_ID));

  sql(`delete from post where id in ('${DRAFT_ID}','${OTHER_ID}')`);
  sql(`delete from "user" where email like '%@write.test'`);
  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((error) => { console.error("harness error:", error.message); process.exit(2); });
