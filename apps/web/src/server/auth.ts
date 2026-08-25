import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { uuidv7 } from "uuidv7";
import { canonicalizeEmail } from "@/lib/email";
import { db } from "./db/client";
import { sendPasswordResetEmail, sendVerificationCodeEmail } from "./email";
import { createProfileForUser } from "./profile-code";

export const auth = betterAuth({
  database: {
    db,
    type: "postgres",
  },
  advanced: {
    database: {
      generateId: () => uuidv7(),
    },
    // Session cookie shared across subdomains in production so a
    // bookween.com login also authenticates dashboard.bookween.com (the
    // admin subdomain) — without this the cookie is host-only and the
    // dashboard host can never see a session (its own /login redirects
    // into /admin, so there is no way to sign in there either).
    // Conditional on the production URL: a hardcoded ".bookween.com"
    // domain would break local-dev login on localhost.
    ...(process.env.BETTER_AUTH_URL?.includes("bookween.com")
      ? { crossSubDomainCookies: { enabled: true, domain: ".bookween.com" } }
      : {}),
  },
  emailAndPassword: {
    enabled: true,
    // Login stays password-only — email verification is a post-signup step,
    // not a login gate.
    requireEmailVerification: false,
    revokeSessionsOnPasswordReset: true,
    async sendResetPassword({ user, url }) {
      await sendPasswordResetEmail(user.email, url);
    },
  },
  user: {
    additionalFields: {
      // Collected at signup for future content/ad personalization — see
      // docs/ARCHITECTURE.md and the 0003 migration. Required on signup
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

      const canonical = canonicalizeEmail(email);
      const existing = await db.selectFrom("user").select(["email", "emailVerified"]).execute();
      const collision = existing.find((row) => canonicalizeEmail(row.email) === canonical);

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
            .select("status")
            .where("id", "=", session.userId)
            .executeTakeFirst();
          if (user?.status === "suspended") return false;
        },
      },
    },
    user: {
      create: {
        // There's no username/@handle concept, and never will be one the
        // user picks themselves — every new user just needs a row in
        // `profile` to exist at all. `code` is auto-generated from their
        // name (see profile-code.ts): first+last name plus a small
        // sequential registration number, e.g. "rahathossain01" — not a
        // public handle they chose, just a readable, guaranteed-unique
        // internal identifier. The site owner's own account is a special
        // case with no number at all (see FOUNDER_EMAIL in profile-code.ts).
        async after(user) {
          await createProfileForUser(user.id, user.name, user.email);
        },
      },
    },
  },
  plugins: [
    emailOTP({
      // NOT overrideDefaultEmailVerification — that hooks the OTP plugin into
      // Better-Auth's core link-based verification trigger instead, and is
      // mutually exclusive with sendVerificationOnSignUp (see the plugin's
      // own after-hook matcher: it only fires when overrideDefaultEmailVerification
      // is falsy). sendVerificationOnSignUp alone is a self-contained hook that
      // sends the OTP directly on /sign-up, which is all we need here.
      sendVerificationOnSignUp: true,
      otpLength: 6,
      expiresIn: 60 * 5,
      async sendVerificationOTP({ email, otp, type }) {
        if (type === "email-verification") {
          await sendVerificationCodeEmail(email, otp);
        }
      },
    }),
  ],
});
