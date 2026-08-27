import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { uuidv7 } from "uuidv7";
import { db } from "./db/client";
import { findCanonicalEmailCollision, wouldShareAnInbox } from "./email-identity";
import {
  sendEmailChangeConfirmation,
  sendNewEmailVerification,
  sendPasswordResetCodeEmail,
  sendVerificationCodeEmail,
} from "./email";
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
  // Step TWO of an email change delivers through here: once the current
  // address has approved the move, Better-Auth sends a verification link to
  // the NEW address, and using that link is what actually updates the
  // account.
  //
  // `sendOnSignUp` is deliberately left off. Signup verification is the
  // emailOTP plugin's seven-digit code (see the plugin config below); adding a
  // second, link-based verification email to signup would be two emails for
  // one step.
  emailVerification: {
    async sendVerificationEmail({ user, url }) {
      await sendNewEmailVerification(user.email, url);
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
    // Changing the email on an account, in two steps across BOTH inboxes: a
    // confirmation link to the address currently on the account, and only
    // then a verification link to the new one. The old inbox authorises the
    // move; the new inbox proves it is reachable. Neither alone is enough,
    // which is what stops a stolen session walking an account over to an
    // address its owner cannot read, and stops anyone parking an account on
    // an address they do not own.
    changeEmail: {
      enabled: true,
      async sendChangeEmailConfirmation({ user, newEmail, url }) {
        // The one-inbox-one-account rule has to hold here too. Better-Auth
        // checks only for an EXACT existing address, so without this the
        // Gmail dots/plus trick that signup refuses would simply work by
        // changing the address afterwards instead.
        //
        // On a collision this does not send, and the endpoint still answers
        // success — the same thing Better-Auth does for an exactly-taken
        // address, so this cannot be used to ask the site whether a given
        // person has an account here. The update hook below is the hard
        // guarantee; this is what keeps a dead link out of the inbox.
        if (await wouldShareAnInbox(newEmail)) return;

        await sendEmailChangeConfirmation(user.email, newEmail, url);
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
            .select("status")
            .where("id", "=", session.userId)
            .executeTakeFirst();
          if (user?.status === "suspended") return false;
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
