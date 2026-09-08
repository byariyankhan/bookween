// Can a phone hold on to what the API sends it?
//
// A native client caches lists in Room and formats dates in the device's own
// locale. Neither is possible if the server sends "2d" and "6 Sept 2026" and
// nothing else: "2d" cannot be rendered in Bengali, and it is wrong by the
// next morning in a cache that was written today.
//
// So the rule this file holds is one line: every payload a phone caches carries
// a machine-readable instant beside whatever the web formatted. It is checked
// by asking the real API rather than by reading the types, because the types
// only say what a handler intends and this is about what it sends.
//
// ── HOW TO RUN ────────────────────────────────────────────────────────────
//
// Same throwaway stack as verify-e2e-encryption.mjs (see its header for the
// Postgres and Redis set-up). NEVER production: it signs accounts up.
//
//   cd apps/web
//   export DATABASE_URL="postgres://bookween@127.0.0.1:55432/bookween_e2e"
//   export REDIS_URL="redis://127.0.0.1:56379"
//   export BETTER_AUTH_SECRET="throwaway-secret-not-a-real-one-0123456789"
//   export BETTER_AUTH_URL="http://127.0.0.1:3112"
//   export NEXT_PUBLIC_SITE_URL="http://127.0.0.1:3112"
//   pnpm exec next dev --webpack -p 3112 &
//   node scripts/verify-app-payloads.mjs
//
// Rate limits are shared in Redis; clear them between runs with
// `redis-cli -p 56379 flushall` or a second run fails with 429s.

import { execFileSync } from "node:child_process";

const BASE = process.env.APP_PAYLOAD_BASE ?? "http://127.0.0.1:3112";
const DB = ["-h", "127.0.0.1", "-p", "55432", "-U", "bookween", "-d", "bookween_e2e", "-tAc"];
const sql = (q) => execFileSync("psql", [...DB, q], { encoding: "utf8" }).trim();

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`);
  if (!ok) failures += 1;
};
const json = async (res) => { try { return JSON.parse(await res.text()); } catch { return null; } };

// An ISO 8601 instant in UTC, which is the only shape a client should have to
// parse. "2026-09-06" and "6 Sept 2026" both fail this on purpose.
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const isInstant = (v) => typeof v === "string" && ISO.test(v) && !Number.isNaN(Date.parse(v));

const PASSWORD = "throwaway-password-123";
async function account(email, name) {
  let res = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: BASE },
    body: JSON.stringify({ email, password: PASSWORD, name, dateOfBirth: "1995-01-01", gender: "other" }),
  });
  if (!res.ok) {
    res = await fetch(`${BASE}/api/auth/sign-in/email`, {
      method: "POST", headers: { "Content-Type": "application/json", Origin: BASE },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
  }
  if (!res.ok) throw new Error(`${email}: ${res.status} ${await res.text()}`);
  const body = await res.json();
  sql(`update "user" set "emailVerified" = true where id = '${body.user.id}'`);
  // The app's own way in: a bearer token, no cookie. Checking these payloads
  // through the credential the app will actually use is the point.
  const call = (path, init = {}) => fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Origin: BASE, Authorization: `Bearer ${body.token}`, ...(init.headers ?? {}) },
  });
  return { userId: body.user.id, call };
}

async function main() {
  sql(`delete from "user" where email like '%@payloads.test'`);

  console.log("\n1. the home feed — the first thing a phone caches\n");
  const feedRes = await fetch(`${BASE}/api/feed/page`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: BASE }, body: JSON.stringify({ offset: 0 }),
  });
  const feed = await json(feedRes);
  const post = feed?.posts?.[0];
  check("the feed answers a guest", feedRes.ok && Array.isArray(feed?.posts), `HTTP ${feedRes.status}`);
  check("a card carries publishedAt as an ISO instant", isInstant(post?.publishedAt), String(post?.publishedAt));
  check("and publishedShort as the web's own label, kept separate",
    typeof post?.publishedShort === "string" && !ISO.test(post.publishedShort), String(post?.publishedShort));
  // The bug this pair exists to prevent: `publishedAt` used to be the formatted
  // string on a card and the ISO instant on the v1 article route. One name, two
  // formats, and a client cannot tell which it is holding.
  if (post?.slug) {
    const article = await json(await fetch(`${BASE}/api/v1/articles/${encodeURIComponent(post.slug)}`, { headers: { Origin: BASE } }));
    check("the article route agrees with the card about what publishedAt means",
      isInstant(article?.publishedAt), String(article?.publishedAt));
    check("and they are the same instant for the same article",
      article?.publishedAt === post.publishedAt, `${article?.publishedAt} vs ${post.publishedAt}`);
  } else {
    check("a published article exists to cross-check", false, "no slug in the feed — seed one");
  }

  console.log("\n2. notifications — a list that ages while the app is closed\n");
  const reader = await account("reader@payloads.test", "Reader");
  const writer = await account("writer@payloads.test", "Writer");
  sql(`update profile set "verifiedCategory" = 'writer' where "userId" = '${writer.userId}'`);
  await reader.call(`/api/follow/${writer.userId}`, { method: "POST" });
  // Backdate it: "2d" and section "this-week" are computed when the response is
  // built, so an old row is what shows they cannot be cached.
  sql(`update notification set "createdAt" = now() - interval '50 hours' where "recipientId" = '${writer.userId}'`);
  const notifications = await json(await writer.call("/api/notifications"));
  const item = notifications?.notifications?.[0];
  check("the follow arrived as a notification", Boolean(item), JSON.stringify(notifications)?.slice(0, 120));
  check("it carries createdAt as an ISO instant", isInstant(item?.createdAt), String(item?.createdAt));
  check("the formatted `time` is still there for the web", typeof item?.time === "string", String(item?.time));
  check("and createdAt is the real instant, not the moment of the request",
    item?.createdAt && Date.now() - Date.parse(item.createdAt) > 40 * 3600 * 1000,
    `age: ${item?.createdAt ? Math.round((Date.now() - Date.parse(item.createdAt)) / 3600000) + "h" : "n/a"}`);

  console.log("\n3. the message inbox — sorted by an instant it never sent\n");
  const conv = await json(await reader.call("/api/conversations", { method: "POST", body: JSON.stringify({ userId: writer.userId }) }));
  await reader.call(`/api/messages/${conv.conversationId}`, { method: "POST", body: JSON.stringify({ text: "hello" }) });
  const inbox = await json(await reader.call("/api/messages"));
  const row = inbox?.conversations?.[0];
  check("the inbox lists the conversation", Boolean(row), JSON.stringify(inbox)?.slice(0, 120));
  check("it carries lastMessageAt as an ISO instant", isInstant(row?.lastMessageAt), String(row?.lastMessageAt));
  check("the formatted `time` is still there for the web", typeof row?.time === "string", String(row?.time));

  console.log("\n4. the thread itself\n");
  const thread = await json(await reader.call(`/api/messages/${conv.conversationId}`));
  const message = thread?.messages?.at(-1);
  check("a message carries createdAt as an ISO instant", isInstant(message?.createdAt), String(message?.createdAt));

  sql(`delete from "user" where email like '%@payloads.test'`);
  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((error) => { console.error("harness error:", error.message); process.exit(2); });
