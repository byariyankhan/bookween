"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState } from "react";
import { AuthButton } from "@/components/auth/auth-button";
import { AuthField, AuthSelectField } from "@/components/auth/auth-field";
import { AuthShell } from "@/components/auth/auth-shell";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";

export type AuthMode = "signup" | "login";

type GenderValue = "" | "male" | "female" | "other" | "prefer-not-to-say";

type FormValues = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  dateOfBirth: string;
  gender: GenderValue;
};

type FieldName = keyof FormValues;
type FormErrors = Partial<Record<FieldName, string>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const namePattern = /^\p{L}+(?:[ '-]\p{L}+)*$/u;
const datePattern = /^(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})$/;

const genderOptions: Array<{ value: Exclude<GenderValue, "">; label: string }> = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer-not-to-say", label: "Prefer not to say" },
];

// Figma 01.01 (Log In) and 01.02 (Sign Up). One heading and one line of
// copy per mode — the previous version carried a separate mobile and
// desktop wording for each, which is how login ended up saying two
// different things about what the screen was for.
const copy = {
  signup: {
    title: "Get started on Bookween",
    subtitle:
      "Create an account to connect with readers, writers and communities who share your literary interests.",
    submit: "Create Account",
    bottomLead: "Already have an account?",
    bottomLink: "Log in",
    bottomHref: "/login",
  },
  login: {
    title: "Welcome back",
    subtitle: "Log in to continue reading and writing.",
    submit: "Log In",
    bottomLead: "Don't have an account?",
    bottomLink: "Sign up",
    bottomHref: "/signup",
  },
} as const;

function letterCount(value: string) {
  return value.match(/\p{L}/gu)?.length ?? 0;
}

function validateName(value: string, label: "First name" | "Last name") {
  const trimmed = value.trim();

  if (!trimmed) {
    return `Enter your ${label.toLowerCase()}.`;
  }

  if (letterCount(trimmed) < 2) {
    return `${label} must be at least 2 letters.`;
  }

  if (!namePattern.test(trimmed)) {
    return `${label} can only contain letters.`;
  }

  return undefined;
}

function parseDateOfBirth(value: string) {
  const match = value.trim().match(datePattern);

  if (!match) {
    return null;
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  // Anchor to UTC midnight, not local midnight — a birth date has no time-of-day,
  // and constructing it in local time means serializing/sending it (toISOString,
  // JSON.stringify) shifts the calendar date by the browser's UTC offset. That
  // shift landed on the server as the *previous* day whenever the server's own
  // timezone (e.g. a UTC container) didn't happen to match the browser's — see
  // migrations/0004_dob_plain_date.ts for the same class of bug on the storage
  // side; this is the client-side half of the actual fix.
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function isAtLeastAge(date: Date, age: number) {
  const today = new Date();
  const latestAllowedDate = new Date(
    Date.UTC(today.getUTCFullYear() - age, today.getUTCMonth(), today.getUTCDate()),
  );

  return date <= latestAllowedDate;
}

function validate(values: FormValues, mode: AuthMode): FormErrors {
  const errors: FormErrors = {};

  if (mode === "signup") {
    errors.firstName = validateName(values.firstName, "First name");
    errors.lastName = validateName(values.lastName, "Last name");

    const dateOfBirth = parseDateOfBirth(values.dateOfBirth);
    if (!values.dateOfBirth.trim()) {
      errors.dateOfBirth = "Enter your date of birth.";
    } else if (!dateOfBirth) {
      errors.dateOfBirth = "Use DD / MM / YYYY.";
    } else if (!isAtLeastAge(dateOfBirth, 13)) {
      errors.dateOfBirth = "You must be at least 13 years old.";
    }

    if (!values.gender) {
      errors.gender = "Select your gender.";
    }
  }

  if (!emailPattern.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (mode === "signup" && values.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  if (mode === "login" && values.password.length === 0) {
    errors.password = "Enter your password.";
  }

  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => Boolean(message)),
  ) as FormErrors;
}


function LoadingSpinner() {
  return (
    <span
      className="size-4 animate-spin rounded-full border-2 border-accent-contrast/30 border-t-accent-contrast"
      aria-hidden="true"
    />
  );
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const passwordInputId = useId();
  const [values, setValues] = useState<FormValues>({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    dateOfBirth: "",
    gender: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stage, setStage] = useState<"form" | "verify">("form");

  const formCopy = copy[mode];
  const isSignup = mode === "signup";
  const [birthDay = "", birthMonth = "", birthYear = ""] = values.dateOfBirth
    .split("/")
    .map((part) => part.trim());
  const isSignupComplete =
    !isSignup ||
    (values.firstName.trim().length > 0 &&
      values.lastName.trim().length > 0 &&
      values.email.trim().length > 0 &&
      values.password.length > 0 &&
      values.dateOfBirth.trim().length > 0 &&
      values.gender.length > 0);

  function updateField<K extends FieldName>(field: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setServerError(null);
    setErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function updateDatePart(part: "day" | "month" | "year", value: string) {
    const digits = value.replace(/\D/g, "").slice(0, part === "year" ? 4 : 2);
    const next = {
      day: birthDay,
      month: birthMonth,
      year: birthYear,
      [part]: digits,
    };
    updateField("dateOfBirth", `${next.day} / ${next.month} / ${next.year}`);
  }

  function setServerFormError(message: string) {
    if (isSignup && /already|registered|exists|exist|duplicate/i.test(message)) {
      // Pass the real server message through — it now distinguishes "this
      // email already has a verified account" from "already has an
      // account, but log in to finish verifying it" (see auth.ts), and a
      // flat hardcoded string here would erase that distinction.
      setErrors((current) => ({ ...current, email: message }));
      return;
    }

    setServerError(message);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const nextErrors = validate(values, mode);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    const { error } =
      mode === "signup"
        ? await authClient.signUp.email({
            name: `${values.firstName.trim()} ${values.lastName.trim()}`,
            email: values.email.trim(),
            password: values.password,
            dateOfBirth: parseDateOfBirth(values.dateOfBirth) as Date,
            gender: values.gender,
          })
        : await authClient.signIn.email({
            email: values.email.trim(),
            password: values.password,
          });
    setIsSubmitting(false);

    if (error) {
      setServerFormError(error.message ?? "Something went wrong. Please try again.");
      return;
    }

    if (isSignup) {
      setStage("verify");
      return;
    }

    router.push("/");
    router.refresh();
  }

  // Signup's verify step renders in place rather than routing: this stage
  // and the form share the /signup route, so a navigation would remount
  // nothing and leave `stage` set. onBackToForm is what actually goes back.
  if (stage === "verify") {
    return (
      <EmailOtpForm
        email={values.email.trim()}
        isSignup
        onBackToForm={() => setStage("form")}
      />
    );
  }

  return (
    <AuthShell
      panel={isSignup ? "signup" : "login"}
      heading={formCopy.title}
      subtitle={formCopy.subtitle}
      footer={
        <p className="text-sm text-text-muted">
          {formCopy.bottomLead}{" "}
          <Link href={formCopy.bottomHref} className="font-semibold text-accent">
            {formCopy.bottomLink}
          </Link>
        </p>
      }
    >
      <form className="flex w-full flex-col gap-4" noValidate onSubmit={handleSubmit}>
        {isSignup && (
          <div className="grid grid-cols-2 gap-3">
            <AuthField
              id="firstName"
              name="firstName"
              label="First name"
              autoComplete="given-name"
              placeholder="First name"
              value={values.firstName}
              error={errors.firstName}
              onChange={(event) => updateField("firstName", event.target.value)}
            />
            <AuthField
              id="lastName"
              name="lastName"
              label="Surname"
              autoComplete="family-name"
              placeholder="Last name"
              value={values.lastName}
              error={errors.lastName}
              onChange={(event) => updateField("lastName", event.target.value)}
            />
          </div>
        )}

        {isSignup && (
          <div className="flex w-full flex-col gap-2">
            <span className="text-sm font-bold text-text-secondary">Date of birth</span>
            {/* Three boxes rather than one text field: a date typed as free
                text has to be re-parsed and corrected, and the parse is the
                part that once shifted every birthday by a day (see
                parseDateOfBirth above). Each box takes digits only. */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: "day", label: "Day", value: birthDay },
                { id: "month", label: "Month", value: birthMonth },
                { id: "year", label: "Year", value: birthYear },
              ].map((field) => (
                <div
                  key={field.id}
                  className={`flex h-12 w-full items-center rounded-[12px] border bg-input px-4 focus-within:border-accent ${
                    errors.dateOfBirth ? "border-error" : "border-border"
                  }`}
                >
                  <input
                    id={`dateOfBirth-${field.id}`}
                    name={`dateOfBirth-${field.id}`}
                    inputMode="numeric"
                    autoComplete={`bday-${field.id}`}
                    aria-label={`Birth ${field.id}`}
                    aria-invalid={Boolean(errors.dateOfBirth)}
                    aria-describedby={
                      field.id === "year" && errors.dateOfBirth ? "dateOfBirth-error" : undefined
                    }
                    className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
                    placeholder={field.label}
                    value={field.value}
                    onChange={(event) =>
                      updateDatePart(field.id as "day" | "month" | "year", event.target.value)
                    }
                  />
                </div>
              ))}
            </div>
            {errors.dateOfBirth ? (
              <p id="dateOfBirth-error" className="text-xs text-error">
                {errors.dateOfBirth}
              </p>
            ) : null}
          </div>
        )}

        {isSignup && (
          <AuthSelectField
            id="gender"
            name="gender"
            label="Gender"
            autoComplete="sex"
            placeholder="Select your gender"
            options={genderOptions}
            value={values.gender}
            error={errors.gender}
            onChange={(event) => updateField("gender", event.target.value as GenderValue)}
          />
        )}

        <AuthField
          id="email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          error={errors.email}
          onChange={(event) => updateField("email", event.target.value)}
        />

        <AuthField
          id={passwordInputId}
          name="password"
          type={showPassword ? "text" : "password"}
          label="Password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          placeholder={isSignup ? "Create a password" : "Enter your password"}
          value={values.password}
          error={errors.password}
          onChange={(event) => updateField("password", event.target.value)}
          labelAccessory={
            isSignup ? undefined : (
              <Link href="/forgot-password" className="text-[13px] font-semibold text-accent">
                Forgot password?
              </Link>
            )
          }
          trailing={
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:text-text"
              onClick={() => setShowPassword((current) => !current)}
            >
              {showPassword ? (
                <EyeOffIcon className="size-5" aria-hidden="true" />
              ) : (
                <EyeIcon className="size-5" aria-hidden="true" />
              )}
            </button>
          }
        />

        {serverError && (
          <p role="alert" className="text-sm leading-5 text-error">
            {serverError}
          </p>
        )}

        <AuthButton type="submit" disabled={isSubmitting || (isSignup && !isSignupComplete)}>
          {isSubmitting && <LoadingSpinner />}
          <span className={isSubmitting ? "ml-2" : ""}>
            {isSubmitting ? "Please wait…" : formCopy.submit}
          </span>
        </AuthButton>

        {isSignup && (
          <p className="text-center text-xs leading-5 text-text-muted">
            By creating an account, you agree to our{" "}
            <Link href="/terms" target="_blank" rel="noreferrer" className="hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" rel="noreferrer" className="hover:underline">
              Privacy Policy
            </Link>
          </p>
        )}
      </form>
    </AuthShell>
  );
}
