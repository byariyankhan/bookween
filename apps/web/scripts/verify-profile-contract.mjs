// Can a phone open a writer's profile?
//
// Until this route existed it could not. Every author name on a card, every
// writer in the followed-writers strip and every article byline carries
// `profileHref: "/id/{code}"`, and /id/[code] is a server component that
// queries Postgres directly — so a native client had a tap target leading to
// a screen it had no way to build. The api-contract records the same gap from
// the other side: the feed's mobile note says the only usable identifier is a
// web path the app must string-parse.
//
// GET /api/v1/users/[code] answers what that page renders. This drives it.
//
// ── HOW TO RUN ────────────────────────────────────────────────────────────
//
// The same throwaway stack as verify-bearer-auth.mjs. NEVER production.
//
//   cd apps/web
//   ...the exports from verify-otp-contract.mjs's header...
//   pnpm exec next dev --webpack -p 3113 &
//   redis-cli -p 56379 flushall
//   node scripts/verify-profile-contract.mjs

import { execFileSync } from "node:child_process";

const BASE = process.env.PROFILE_BASE ?? "http://127.0.0.1:3113";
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

async function main() {
  sql(`delete from "user" where email like '%@profile.test'`);

  const writer = await json(await signUp("writer@profile.test", "আরিয়ান খান"));
  const reader = await json(await signUp("reader@profile.test", "Plain Reader"));
  for (const e of ["writer@profile.test", "reader@profile.test"]) {
    sql(`update "user" set "emailVerified" = true where email = '${e}'`);
  }
  const writerId = writer.user.id;
  const readerId = reader.user.id;

  // A writer is an account with a verification category. Give this one a
  // category, a bio and a place, the way the profile page expects to find it.
  const slug = sql(`select slug from "verificationCategory" limit 1`);
  sql(`update profile set "verifiedCategory" = '${slug}', bio = 'Writes about rivers.', "countryCode"='BD', "regionCode"='A' where "userId" = '${writerId}'`);
  const code = sql(`select code from profile where "userId" = '${writerId}'`);

  console.log("\n1. a writer's profile, to a signed-out reader\n");
  let res = await fetch(`${BASE}/api/v1/users/${code}`, { headers: { Origin: BASE } });
  let body = await json(res);
  check("answers without a session", res.status === 200, `HTTP ${res.status}`);
  check("with the Bengali name intact", body?.name === "আরিয়ান খান", JSON.stringify(body?.name));
  check("the profile code, which is how it was found", body?.code === code);
  check("the bio", body?.bio === "Writes about rivers.", JSON.stringify(body?.bio));
  check("the location resolved to a label, not two codes",
    body?.location === "Barisal, Bangladesh", JSON.stringify(body?.location));
  check("isWriter true, because a category is what makes one", body?.isWriter === true);
  check("and the badge carries a label and a meaning, not just a slug",
    typeof body?.badge?.label === "string" && typeof body?.badge?.meaning === "string" && body?.badge?.slug === slug,
    JSON.stringify(body?.badge?.label));
  check("followers is a number", body?.followers === 0, String(body?.followers));
  check("isFollowing is false with no session to follow from", body?.isFollowing === false);
  check("joinedAt is an ISO instant, not a formatted date",
    typeof body?.joinedAt === "string" && !Number.isNaN(Date.parse(body.joinedAt)), String(body?.joinedAt));
  check("posts is an array", Array.isArray(body?.posts), `${body?.posts?.length} posts`);

  console.log("\n2. what it must NOT carry\n");
  const asText = JSON.stringify(body);
  check("no email address", !asText.includes("@profile.test"), asText.slice(0, 120));
  // How many people a writer follows is private on this site — the page has
  // no query for it, and neither may this.
  check("no following count", body?.following === undefined && !("followingCount" in (body ?? {})));
  // Reading activity IS carried, and deliberately: it is public on this site
  // (the founder's call — the point is letting friends see and compare), and
  // without it a reader's profile on a phone had nothing on it at all. What
  // must not appear is a FORMATTED one — a client decides the wording.
  check("reading statistics, as numbers under their own key",
    typeof body?.readingStats?.monthArticles === "number" &&
      typeof body?.readingStats?.lifetimeArticles === "number",
    JSON.stringify(body?.readingStats));
  check("and interests, with their live labels", Array.isArray(body?.interests));

  console.log("\n2b. the writer half, which decides the LAYOUT\n");
  check("services is an array", Array.isArray(body?.services));
  // "Books" for an author, "Portfolio" for a designer, or whatever an admin
  // renamed it to for that category — never a mapping compiled into a client.
  check("servicesLabel is a word the server chose",
    typeof body?.servicesLabel === "string" && body.servicesLabel.length > 0,
    JSON.stringify(body?.servicesLabel));
  check("series is an array", Array.isArray(body?.series));
  check("viewerMembership says where the CALLER stands",
    body?.viewerMembership === "none", JSON.stringify(body?.viewerMembership));
  check("checkoutAvailable is a boolean, so a dead Join button can be disabled",
    typeof body?.checkoutAvailable === "boolean");

  console.log("\n3. isFollowing is about the CALLER\n");
  const readerToken = reader.token;
  res = await fetch(`${BASE}/api/v1/users/${code}`, {
    headers: { Origin: BASE, Authorization: `Bearer ${readerToken}` },
  });
  check("a signed-in stranger is not following", (await json(res))?.isFollowing === false);

  await fetch(`${BASE}/api/follow/${writerId}`, {
    method: "POST", headers: { Origin: BASE, Authorization: `Bearer ${readerToken}` },
  });
  res = await fetch(`${BASE}/api/v1/users/${code}`, {
    headers: { Origin: BASE, Authorization: `Bearer ${readerToken}` },
  });
  body = await json(res);
  check("after following, isFollowing is true for that reader", body?.isFollowing === true);
  check("and the follower count moved", body?.followers === 1, String(body?.followers));

  res = await fetch(`${BASE}/api/v1/users/${code}`, { headers: { Origin: BASE } });
  check("but not for anyone else", (await json(res))?.isFollowing === false);

  console.log("\n4. a reader is not a writer\n");
  const readerCode = sql(`select code from profile where "userId" = '${readerId}'`);
  body = await json(await fetch(`${BASE}/api/v1/users/${readerCode}`, { headers: { Origin: BASE } }));
  check("isWriter false", body?.isWriter === false);
  check("and no badge at all, rather than an empty one", body?.badge === null, JSON.stringify(body?.badge));
  // `verifiedCategory` IS the branch: a reader gets the reader layout (Add
  // Friend, interests, reading activity) and none of the writer's shelves, so
  // every writer-only list comes back empty rather than absent.
  check("no services", Array.isArray(body?.services) && body.services.length === 0);
  check("no series", Array.isArray(body?.series) && body.series.length === 0);
  check("no membership price", body?.membershipPriceUsdCents === null);
  check("but the reader's own two sections are here",
    Array.isArray(body?.interests) && body?.readingStats != null);

  console.log("\n4b. a PRIVATE series is the writer's own shelf\n");
  const seriesId = "01920000-0000-7000-8000-00000000ab01";
  sql(`insert into series (id, "userId", title, visibility, "createdAt", "updatedAt")
       values ('${seriesId}', '${writerId}', 'Notes in progress', 'private', now(), now())`);
  body = await json(await fetch(`${BASE}/api/v1/users/${code}`, { headers: { Origin: BASE } }));
  check("a visitor is not told it exists", (body?.series ?? []).length === 0,
    JSON.stringify(body?.series));
  body = await json(await fetch(`${BASE}/api/v1/users/${code}`, {
    headers: { Origin: BASE, Authorization: `Bearer ${writer.token}` },
  }));
  check("its owner is", (body?.series ?? []).some((s) => s.visibility === "private"),
    JSON.stringify(body?.series));

  console.log("\n5. and a code nobody holds\n");
  res = await fetch(`${BASE}/api/v1/users/definitely-not-a-code`, { headers: { Origin: BASE } });
  check("is a real 404", res.status === 404, `HTTP ${res.status}`);

  sql(`delete from series where "userId" = '${writerId}'`);
  sql(`delete from "user" where email like '%@profile.test'`);
  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((error) => { console.error("harness error:", error.message); process.exit(2); });
