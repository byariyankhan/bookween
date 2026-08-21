"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState } from "react";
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

const copy = {
  signup: {
    title: "Create your account",
    subtitle: "Join bookween and start writing",
    submit: "Create Account",
    bottomLead: "Already have an account?",
    bottomLink: "Sign in",
    bottomHref: "/login",
  },
  login: {
    title: "Welcome back",
    subtitle: "Sign in to continue reading and writing",
    submit: "Sign In",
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

function formatDateOfBirthInput(raw: string) {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);
  return [day, month, year].filter(Boolean).join(" / ");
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

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p id={id} className="mt-2 text-xs leading-4 text-error">
      {message}
    </p>
  );
}

function CalendarGlyph({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M 2 0 L 2 2 M 14 0 L 14 2 M 0 6 L 16 6 M 1 2 L 15 2 C 15.5 2 16 2.5 16 3 L 16 15 C 16 15.5 15.5 16 15 16 L 1 16 C 0.5 16 0 15.5 0 15 L 0 3 C 0 2.5 0.5 2 1 2 Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.4}
      />
    </svg>
  );
}

function ChevronDownGlyph({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 10 5"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M 0 0 L 5 5 L 10 0"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.6}
      />
    </svg>
  );
}

function LoadingSpinner() {
  return (
    <span
      className="size-4 animate-spin rounded-full border-2 border-text/30 border-t-text"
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
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stage, setStage] = useState<"form" | "verify">("form");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">(
    "idle",
  );

  const formCopy = copy[mode];
  const isSignup = mode === "signup";
  const isSignupComplete =
    !isSignup ||
    (values.firstName.trim().length > 0 &&
      values.lastName.trim().length > 0 &&
      values.email.trim().length > 0 &&
      values.password.length > 0 &&
      values.dateOfBirth.trim().length > 0 &&
      values.gender.length > 0);

  const inputClassName = `h-12 w-full border px-4 text-sm text-text transition-colors focus:border-accent focus:outline-none ${
    isSignup
      ? "rounded-[8px] border-text-muted/15 bg-message-input placeholder:text-text-muted/40"
      : "rounded-control border-text-muted/20 bg-input placeholder:text-text-muted/50"
  }`;
  const labelClassName = `block text-[13px] font-medium leading-4 ${
    isSignup ? "mb-1.5 text-text-muted" : "mb-3 text-body"
  }`;
  const fieldSpacingClassName = isSignup ? "space-y-4" : "space-y-6";
  const formSpacingClassName = isSignup ? "mt-7" : "mt-10";
  const buttonRadiusClassName = isSignup ? "rounded-[8px]" : "rounded-control";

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

  function setServerFormError(message: string) {
    if (isSignup && /already|registered|exists|exist|duplicate/i.test(message)) {
      setErrors((current) => ({
        ...current,
        email: "Email is already registered.",
      }));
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

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOtpError(null);

    if (otp.trim().length === 0) {
      setOtpError("Enter the code we sent you.");
      return;
    }

    setIsVerifying(true);
    const { error } = await authClient.emailOtp.verifyEmail({
      email: values.email.trim(),
      otp: otp.trim(),
    });
    setIsVerifying(false);

    if (error) {
      setOtpError(error.message ?? "That code didn't work. Please try again.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  async function handleResendCode() {
    setResendState("sending");
    await authClient.emailOtp.sendVerificationOtp({
      email: values.email.trim(),
      type: "email-verification",
    });
    setResendState("sent");
  }

  if (stage === "verify") {
    return (
      <section className="w-full max-w-[420px]" aria-labelledby="verify-title">
        <h1
          id="verify-title"
          className="text-[28px] font-bold leading-tight text-text"
        >
          Check your email
        </h1>
        <p className="mt-3 text-sm leading-5 text-text-muted">
          We sent a 6-digit code to <span className="text-text">{values.email}</span>.
          Enter it below to verify your account.
        </p>

        <form className="mt-10" noValidate onSubmit={handleVerify}>
          <label className={labelClassName} htmlFor="otp">
            Verification code
          </label>
          <input
            id="otp"
            name="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-invalid={Boolean(otpError)}
            aria-describedby={otpError ? "otp-error" : undefined}
            className={`${inputClassName} text-center text-lg tracking-[0.5em] ${
              otpError ? "border-error" : ""
            }`}
            placeholder="------"
            maxLength={6}
            value={otp}
            onChange={(event) => {
              setOtp(event.target.value.replace(/[^0-9]/g, ""));
              setOtpError(null);
            }}
          />
          <FieldError id="otp-error" message={otpError ?? undefined} />

          <button
            type="submit"
            disabled={isVerifying}
            className={`mt-6 flex h-[50px] w-full items-center justify-center gap-2 ${buttonRadiusClassName} bg-accent text-base font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {isVerifying && <LoadingSpinner />}
            {isVerifying ? "Verifying..." : "Verify email"}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between text-sm leading-5">
          <button
            type="button"
            disabled={resendState === "sending"}
            onClick={handleResendCode}
            className="font-semibold text-accent transition-colors hover:text-accent-hover disabled:opacity-60"
          >
            {resendState === "sent"
              ? "Code resent"
              : resendState === "sending"
                ? "Sending..."
                : "Resend code"}
          </button>
          <button
            type="button"
            onClick={() => {
              router.push("/");
              router.refresh();
            }}
            className="text-text-muted transition-colors hover:text-text"
          >
            Skip for now
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full max-w-[420px]" aria-labelledby={`${mode}-title`}>
      <h1
        id={`${mode}-title`}
        className="text-[28px] font-bold leading-tight text-text"
      >
        {formCopy.title}
      </h1>
      <p className="mt-3 text-sm leading-5 text-text-muted">{formCopy.subtitle}</p>

      <form className={formSpacingClassName} noValidate onSubmit={handleSubmit}>
        <div className={fieldSpacingClassName}>
          {isSignup && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClassName} htmlFor="firstName">
                  First Name
                </label>
                <input
                  id="firstName"
                  name="firstName"
                  autoComplete="given-name"
                  aria-invalid={Boolean(errors.firstName)}
                  aria-describedby={
                    errors.firstName ? "firstName-error" : undefined
                  }
                  className={`${inputClassName} ${
                    errors.firstName ? "border-error" : ""
                  }`}
                  placeholder="First name"
                  value={values.firstName}
                  onChange={(event) =>
                    updateField("firstName", event.target.value)
                  }
                />
                <FieldError id="firstName-error" message={errors.firstName} />
              </div>

              <div>
                <label className={labelClassName} htmlFor="lastName">
                  Last Name
                </label>
                <input
                  id="lastName"
                  name="lastName"
                  autoComplete="family-name"
                  aria-invalid={Boolean(errors.lastName)}
                  aria-describedby={errors.lastName ? "lastName-error" : undefined}
                  className={`${inputClassName} ${
                    errors.lastName ? "border-error" : ""
                  }`}
                  placeholder="Last name"
                  value={values.lastName}
                  onChange={(event) => updateField("lastName", event.target.value)}
                />
                <FieldError id="lastName-error" message={errors.lastName} />
              </div>
            </div>
          )}

          <div>
            <label className={labelClassName} htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
              className={`${inputClassName} ${errors.email ? "border-error" : ""}`}
              placeholder="you@example.com"
              value={values.email}
              onChange={(event) => updateField("email", event.target.value)}
            />
            <FieldError id="email-error" message={errors.email} />
          </div>

          <div>
            <div
              className={
                isSignup
                  ? "mb-1.5 flex items-center justify-between gap-4"
                  : "mb-3 flex items-center justify-between gap-4"
              }
            >
              <label
                className={`block text-[13px] font-medium leading-4 ${
                  isSignup ? "text-text-muted" : "text-body"
                }`}
                htmlFor={passwordInputId}
              >
                Password
              </label>
              {!isSignup && (
                <button
                  type="button"
                  className="text-[13px] font-medium leading-4 text-accent transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
                  onClick={() => setIsResetOpen(true)}
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id={passwordInputId}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "password-error" : undefined}
                className={`${inputClassName} pr-12 ${
                  errors.password ? "border-error" : ""
                }`}
                placeholder={isSignup ? "Create a password" : "Enter your password"}
                value={values.password}
                onChange={(event) => updateField("password", event.target.value)}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-hover hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? (
                  <EyeOffIcon className="size-5" aria-hidden="true" />
                ) : (
                  <EyeIcon className="size-5" aria-hidden="true" />
                )}
              </button>
            </div>
            <FieldError id="password-error" message={errors.password} />
          </div>

          {isSignup && (
            <>
              <div>
                <label className={labelClassName} htmlFor="dateOfBirth">
                  Date of Birth
                </label>
                <div className="relative">
                  <input
                    id="dateOfBirth"
                    name="dateOfBirth"
                    type="text"
                    inputMode="numeric"
                    autoComplete="bday"
                    aria-invalid={Boolean(errors.dateOfBirth)}
                    aria-describedby={
                      errors.dateOfBirth ? "dateOfBirth-error" : undefined
                    }
                    className={`${inputClassName} pr-12 ${
                      errors.dateOfBirth ? "border-error" : ""
                    }`}
                    placeholder="DD / MM / YYYY"
                    maxLength={14}
                    value={values.dateOfBirth}
                    onChange={(event) =>
                      updateField(
                        "dateOfBirth",
                        formatDateOfBirthInput(event.target.value),
                      )
                    }
                  />
                  <CalendarGlyph className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-text-muted/50" />
                </div>
                <FieldError
                  id="dateOfBirth-error"
                  message={errors.dateOfBirth}
                />
              </div>

              <div>
                <label className={labelClassName} htmlFor="gender">
                  Gender
                </label>
                <div className="relative">
                  <select
                    id="gender"
                    name="gender"
                    autoComplete="sex"
                    aria-invalid={Boolean(errors.gender)}
                    aria-describedby={errors.gender ? "gender-error" : undefined}
                    className={`${inputClassName} appearance-none pr-12 ${
                      values.gender ? "text-text" : "text-text-muted/40"
                    } ${errors.gender ? "border-error" : ""}`}
                    value={values.gender}
                    onChange={(event) =>
                      updateField("gender", event.target.value as GenderValue)
                    }
                  >
                    <option value="" disabled>
                      Select gender
                    </option>
                    {genderOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDownGlyph className="pointer-events-none absolute right-4 top-1/2 h-[5px] w-2.5 -translate-y-1/2 text-text-muted/50" />
                </div>
                <FieldError id="gender-error" message={errors.gender} />
              </div>
            </>
          )}
        </div>

        {serverError && (
          <p role="alert" className="mt-4 text-sm leading-5 text-error">
            {serverError}
          </p>
        )}

        {isSignup && (
          <p className="mt-[18px] text-xs leading-5 text-text-muted/60">
            By creating an account, you agree to our{" "}
            <Link
              href="/terms"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-body hover:underline"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-body hover:underline"
            >
              Privacy Policy
            </Link>
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || (isSignup && !isSignupComplete)}
          className={`flex h-[50px] w-full items-center justify-center gap-2 ${buttonRadiusClassName} bg-accent text-base font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${
            isSignup ? "mt-3" : "mt-[18px]"
          }`}
        >
          {isSubmitting && <LoadingSpinner />}
          {isSubmitting ? "Please wait..." : formCopy.submit}
        </button>
      </form>

      <p
        className={`text-center text-sm leading-5 text-text-muted ${
          isSignup ? "mt-10" : "mt-[22px]"
        }`}
      >
        {formCopy.bottomLead}{" "}
        <Link
          href={formCopy.bottomHref}
          className="font-semibold text-accent transition-colors hover:text-accent-hover"
        >
          {formCopy.bottomLink}
        </Link>
      </p>

      {isResetOpen && (
        <div
          className="fixed inset-0 z-overlay flex items-center justify-center bg-canvas/80 px-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="password-reset-title"
        >
          <div className="w-full max-w-[420px] rounded-card border border-text-muted/20 bg-surface p-6 shadow-card">
            <h2
              id="password-reset-title"
              className="text-xl font-bold leading-7 text-text"
            >
              Reset password
            </h2>
            <p className="mt-2 text-sm leading-5 text-text-muted">
              Enter your email to start password reset.
            </p>
            <label
              className="mt-6 block text-[13px] font-medium leading-4 text-body"
              htmlFor="resetEmail"
            >
              Email
            </label>
            <input
              id="resetEmail"
              name="resetEmail"
              type="email"
              autoComplete="email"
              className={`${inputClassName} mt-3`}
              placeholder="you@example.com"
              defaultValue={values.email}
            />
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="h-10 rounded-control border border-text-muted/30 px-5 text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => setIsResetOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="h-10 rounded-control bg-accent px-5 text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => setIsResetOpen(false)}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
