import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { bearer, emailOTP } from "better-auth/plugins";
import { uuidv7 } from "uuidv7";
import { db } from "./db/client";
import { findCanonicalEmailCollision, wouldShareAnInbox } from "./email-identity";
import {
  sendPasswordResetCodeEmail,
  sendVerificationCodeEmail,
} from "./email";
import { createProfileForUser } from "./profile-code";

// `better-auth` is pinned to an EXACT version in package.json (1.7.1), not a
// caret range. That is deliberate and load-bearing:
//
// 0002_account_issuer.ts added `account.issuer` as NOT NULL, because 1.7.1
// writes it and enforces uniqueness on (issuer, accountId). From 1.7.3 the
// library stopped writing that column at all, and its startup schema check
// refuses to run against it — "Required columns Better Auth never writes:
// account.issuer. Inserts into account will fail." That is SIGNUP, broken.
//
// The reason the pin matters more than usual: nothing in CI can catch it.
// The check runs at runtime against a real database, and the checks job has
// none — so a caret range would let a routine lockfile refresh ship a
// site where nobody can create an account, with every check green.
//
// Upgrading past 1.7.1 is therefore a deliberate migration, not a version
// bump: make `issuer` nullable (or drop it and its unique index), decide
// what replaces that uniqueness guarantee, and follow
// https://www.better-auth.com/docs/guides/1-7-upgrade-guide first.
export const auth = betterAuth({
  database: {
    db,
    type: "postgres",
  },
  advanced: {
    database: {
      generateId: () => uuidv7(),
    },
    // No crossSubDomainCookies: the dashboard subdomain has its own
    // separate auth (src/server/admin-auth.ts, founder's call 2026-08-25),
    // so a site session has no reason to reach dashboard.bookween.com —
    // keeping the session cookie host-only is the smaller surface.
  },
  emailAndPassword: {
    enabled: true,
    // Login stays password-only — email verification is a post-signup step,
    // not a login gate.
    requireEmailVerification: false,
    revokeSessionsOnPasswordReset: true,
    // No sendResetPassword hook, deliberately. That is Better-Auth's
    // LINK-based reset, and this product does not send auth links any more
    // (founder, 2026-08-27): a reset is a 7-digit code, same as signup
    // verification, delivered through the emailOTP plugin's
    // `forget-password` type below. Leaving this hook in place would keep a
    // second, link-shaped way to reset a password alive alongside it.
  },
  // Better-Auth's link-based verification is not wired to a sender. Signup
  // verification is the emailOTP plugin's seven-digit code (see the plugin
  // config below), and the email change has its own code flow — so nothing
  // in this app sends a verification LINK, and there is no sender here for
  // one to arrive through.
  user: {
    additionalFields: {
      // Collected at signup for future content/ad personalization — see the
      // 0003 migration. Nothing reads either field yet. Required on signup
      // (enforced client-side in auth-form.tsx), so no default value.
      dateOfBirth: {
        type: "date",
        required: true,
      },
      gender: {
        type: "string",
        required: true,
      },
    },
    // Real account deletion (Settings → Account). Better-Auth verifies the
    // caller's password and deletes its own user/session rows; the
    // beforeDelete hook is where every app-owned row (posts, comments,
    // friendships, messages, profile, …) and stored image/document gets
    // removed — none of this app's tables have FK cascades, so it has to
    // be explicit. See src/server/account-deletion.ts.
    deleteUser: {
      enabled: true,
      async beforeDelete(user) {
        const { deleteAllUserData } = await import("@/server/account-deletion");
        await deleteAllUserData(user.id);
      },
    },
    // Better-Auth's own `changeEmail` is deliberately NOT enabled. It is
    // link-based, and a token that moves an account travels through the
    // address bar, browser history and the Referer of the next navigation
    // — the same property that got the link-based password reset removed.
    //
    // Changing an email goes through /api/user/email-change instead: the
    // current password, then a code typed into the screen that asked for
    // it. Leaving Better-Auth's version enabled alongside would keep a
    // second, weaker way in reachable by anyone who knew the endpoint.
    // One real inbox, one account. Better-Auth's own unique-email check
    // already catches an exact (case-insensitive) repeat, but not the
    // Gmail dots/plus-addressing trick (`t.e.st+2@gmail.com` is a different
    // string that still lands in the same inbox as `test@gmail.com`) — this
    // is the cheap, common way someone would otherwise farm unlimited
    // accounts off a single real address. Scoped to `create-user` only;
    // sign-in/link-account don't create a new account, so nothing to guard.
    async validateUserInfo({ user, source }) {
      if (source.action !== "create-user") return;
      const email = typeof user.email === "string" ? user.email : null;
      if (!email) return;

      const collision = await findCanonicalEmailCollision(email);

      if (collision) {
        // Email verification is mandatory now (see proxy.ts) — an
        // unverified match almost always means someone abandoned signup
        // and is trying again, not a stranger squatting their address.
        // Pointing them at logging in (which routes straight to
        // /verify-email for an unverified session) actually gets them
        // unstuck, instead of a generic "use another email" that implies
        // they need a different address entirely.
        return {
          error: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
          errorDescription: collision.emailVerified
            ? "An account already exists for this email address."
            : "An account already exists for this email address but hasn't been verified yet — log in to finish verifying it.",
        };
      }
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh once per day of activity
  },
  databaseHooks: {
    session: {
      create: {
        // The real sign-in block for a suspended account. Suspending
        // deletes every existing session (see the admin status route), so
        // this is the other half: without it a suspended user could just
        // log in again and get a fresh one. Returning `false` refuses the
        // session — Better-Auth's own docs point at this hook for exactly
        // this. Read fresh from the DB per sign-in, so reinstating takes
        // effect on the very next attempt.
        async before(session) {
          const user = await db
            .selectFrom("user")
            .select(["status", "statusReason"])
            .where("id", "=", session.userId)
            .executeTakeFirst();
          if (user?.status !== "suspended") return;
          throw new APIError("FORBIDDEN", {
            code: "ACCOUNT_SUSPENDED",
            message: "Your account is suspended.",
            reason: user.statusReason ?? null,
          });
        },
      },
    },
    user: {
      update: {
        // The unbypassable half of the rule above. validateUserInfo never
        // runs for an update (its actions are create-user / link-account /
        // sign-in only), and the write that actually moves an address
        // happens later, when the new inbox's link is used — far from the
        // request that asked for it. This is the last point every one of
        // those paths passes through.
        //
        // It deliberately does NOT try to identify the current user from
        // the hook context: asking for a session id there returned
        // undefined on the very path that matters, and the account's own
        // row then looked like a collision with itself — which blocked
        // ordinary email verification outright. wouldShareAnInbox compares
        // addresses instead, so it needs no context at all.
        async before(user) {
          if (typeof user.email !== "string") return;
          if (await wouldShareAnInbox(user.email)) return false;
        },
      },
      create: {
        // There's no username/@handle concept, and never will be one the
        // user picks themselves — every new user just needs a row in
        // `profile` to exist at all. `code` is auto-generated from their
        // name (see profile-code.ts): first+last name plus a small
        // sequential registration number, e.g. "rahathossain01" — not a
        // public handle they chose, just a readable, guaranteed-unique
        // internal identifier.
        async after(user) {
          await createProfileForUser(user.id, user.name);
        },
      },
    },
  },
  plugins: [
    // The whole of native authentication.
    //
    // A phone cannot keep a session cookie in the Android Keystore or the iOS
    // Keychain, which is where a credential on a device belongs. This plugin's
    // `before` hook fires only when an `authorization` header is present, and
    // it writes the token into Better-Auth's OWN request context as the session
    // cookie. `dist/api/dispatch.mjs` runs plugin hooks for `auth.api.*` calls
    // as well as for the HTTP router, so every one of this codebase's
    // `auth.api.getSession({ headers })` call sites — including all three in
    // proxy.ts, and the SSE route — resolves a bearer session with no change to
    // any route file. That property is why this is one line and not a parallel
    // auth path; see packages/api-contract/contract/authentication.md for what
    // was rejected and why.
    //
    // No `requireSignature`. Sign-in returns the RAW session token in its body,
    // which is what an app can practically store; the plugin signs an unsigned
    // token with the server secret before verifying it. Requiring a signature
    // would mean the app had to carry the signed cookie value instead, for no
    // gain — the secret does the same work either way.
    //
    // The session row is the same row the web uses. Suspension still deletes
    // every session in the transaction that sets user.status, so a suspended
    // reader's app stops working at the same instant their browser does.
    bearer(),
    emailOTP({
      // NOT overrideDefaultEmailVerification — that hooks the OTP plugin into
      // Better-Auth's core link-based verification trigger instead, and is
      // mutually exclusive with sendVerificationOnSignUp (see the plugin's
      // own after-hook matcher: it only fires when overrideDefaultEmailVerification
      // is falsy). sendVerificationOnSignUp alone is a self-contained hook that
      // sends the OTP directly on /sign-up, which is all we need here.
      sendVerificationOnSignUp: true,
      // Seven digits, not the plugin's default six (founder, 2026-08-27).
      otpLength: 7,
      expiresIn: 60 * 5,
      // The plugin's own default, stated rather than inherited because the
      // UI shows the consequence: after this many wrong codes the entry is
      // discarded and the reader has to request a new one (Figma 01.09).
      allowedAttempts: 3,
      async sendVerificationOTP({ email, otp, type }) {
        if (type === "email-verification") {
          await sendVerificationCodeEmail(email, otp);
          return;
        }
        // Password reset, since 2026-08-27. Its own template: the subject
        // and the copy have to say which of the two codes this is, or a
        // reader with both emails open enters the wrong one.
        if (type === "forget-password") {
          await sendPasswordResetCodeEmail(email, otp);
        }
      },
    }),
  ],
});
