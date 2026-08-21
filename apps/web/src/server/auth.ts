import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { sql } from "kysely";
import { uuidv7 } from "uuidv7";
import { canonicalizeEmail } from "@/lib/email";
import { db } from "./db/client";
import { sendVerificationCodeEmail } from "./email";

export const auth = betterAuth({
  database: {
    db,
    type: "postgres",
  },
  advanced: {
    database: {
      generateId: () => uuidv7(),
    },
  },
  emailAndPassword: {
    enabled: true,
    // Login stays password-only — email verification is a post-signup step,
    // not a login gate.
    requireEmailVerification: false,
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
      const existing = await db.selectFrom("user").select("email").execute();
      const collision = existing.some((row) => canonicalizeEmail(row.email) === canonical);

      if (collision) {
        return {
          error: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
          errorDescription: "An account already exists for this email address.",
        };
      }
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh once per day of activity
  },
  databaseHooks: {
    user: {
      create: {
        // There's no username concept — every new user just needs a row in
        // `profile` to exist at all. `code` is an auto-generated internal
        // identifier (a Postgres sequence, so it's collision-free with no
        // retry logic needed), not a public handle — see 0005_profile_code.ts.
        async after(user) {
          const { rows } = await sql<{
            code: string;
          }>`select nextval('profile_code_seq')::text as code`.execute(db);
          await db
            .insertInto("profile")
            .values({ userId: user.id, code: rows[0].code })
            .execute();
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
