"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState } from "react";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import { AnimatedBookLogo } from "@/components/navigation/animated-book-logo";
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
    title: "Get started on Bookween",
    subtitle:
      "Create an account to connect with readers, writers and communities who share your literary interests.",
    submit: "Create Account",
    bottomLead: "Already have an account?",
    bottomLink: "Login",
    bottomHref: "/login",
  },
  login: {
    title: "Welcome back",
    subtitle: "Login to continue reading and writing",
    submit: "Login",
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

  const inputClassName = `h-12 w-full border px-4 text-sm text-text transition-colors focus:border-accent focus:outline-none ${
    isSignup
      ? "rounded-control border-text/15 bg-[#0e1424] placeholder:text-text-muted/40 lg:rounded-pill"
      : "rounded-control border-text-muted/20 bg-input placeholder:text-text-muted/50"
  }`;
  const labelClassName = `block text-[13px] font-medium leading-4 ${
    isSignup ? "mb-2 text-text-muted" : "mb-3 text-body"
  }`;
  const fieldSpacingClassName = isSignup ? "space-y-6 lg:space-y-7" : "space-y-6";
  const formSpacingClassName = isSignup ? "mt-5 lg:mt-11" : "mt-3 lg:mt-10";
  const buttonRadiusClassName = isSignup ? "rounded-control lg:rounded-pill" : "rounded-control";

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
    <section
      className={`auth-form w-full ${isSignup ? "max-w-[460px]" : "max-w-[420px]"}`}
      aria-labelledby={`${mode}-title`}
    >
      <h1
        id={`${mode}-title`}
        className={`${isSignup ? "text-2xl lg:text-[36px]" : "text-[28px]"} font-bold leading-tight text-text`}
      >
        {isSignup ? (
          <>
            Get started on <AnimatedBookLogo className="-ml-3 mr-0 inline-block h-6 w-8 -translate-y-px align-middle lg:hidden" />
            <span className="-ml-2 inline-block translate-y-1 text-[30px] text-accent lg:ml-0 lg:translate-y-0 lg:text-[36px] lg:text-text">Bookween</span>
          </>
        ) : (
          <>
            <span className="text-xl lg:hidden">
              Log in to <AnimatedBookLogo className="-ml-3 mr-0 inline-block h-5 w-7 -translate-y-px align-middle" />
              <span className="-ml-2 inline-block translate-y-1 text-[28px] text-accent">Bookween</span>
            </span>
            <span className="hidden lg:inline">{formCopy.title}</span>
          </>
        )}
      </h1>
      <p className="mt-2 max-w-[460px] text-sm leading-5 text-text-muted lg:leading-4">
        {isSignup ? (
          formCopy.subtitle
        ) : (
          <>
            <span className="lg:hidden">Return to your personalized library and articles.</span>
            <span className="hidden lg:inline">{formCopy.subtitle}</span>
          </>
        )}
      </p>

      <form className={formSpacingClassName} noValidate onSubmit={handleSubmit}>
        <div className={fieldSpacingClassName}>
          {isSignup && (
            <div>
              <span className="mb-2 block text-[13px] font-medium leading-4 text-text-muted lg:hidden">
                Name
              </span>
              <div className="grid grid-cols-2 gap-3 lg:gap-4">
              <div>
                <label className={`hidden lg:block ${labelClassName}`} htmlFor="firstName">
                  First name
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
                <label className={`hidden lg:block ${labelClassName}`} htmlFor="lastName">
                  Surname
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
            </div>
          )}

          {isSignup && (
            <div>
              <span className={labelClassName}>Date of birth</span>
              <div className="mb-1.5 hidden grid-cols-3 gap-3 text-xs font-medium text-text-muted lg:grid">
                <span>Day</span>
                <span>Month</span>
                <span>Year</span>
              </div>
              <div className="grid grid-cols-[1fr_1fr_1fr] gap-3">
                {[
                  { id: "day", label: "Day", value: birthDay },
                  { id: "month", label: "Month", value: birthMonth },
                  { id: "year", label: "Year", value: birthYear },
                ].map((field) => (
                  <div key={field.id} className="relative">
                    <input
                      id={`dateOfBirth-${field.id}`}
                      name={`dateOfBirth-${field.id}`}
                      inputMode="numeric"
                      autoComplete={`bday-${field.id}`}
                      aria-label={`Birth ${field.id}`}
                      aria-invalid={Boolean(errors.dateOfBirth)}
                      aria-describedby={
                        field.id === "year" && errors.dateOfBirth
                          ? "dateOfBirth-error"
                          : undefined
                      }
                      className={`${inputClassName} pr-8 lg:text-center ${errors.dateOfBirth ? "border-error" : ""}`}
                      placeholder={field.label}
                      value={field.value}
                      onChange={(event) =>
                        updateDatePart(field.id as "day" | "month" | "year", event.target.value)
                      }
                    />
                    <ChevronDownGlyph className="pointer-events-none absolute right-4 top-1/2 h-[5px] w-2.5 -translate-y-1/2 text-text-muted/50 lg:hidden" />
                  </div>
                ))}
              </div>
              <FieldError id="dateOfBirth-error" message={errors.dateOfBirth} />
            </div>
          )}

          {isSignup && (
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
                    Select your gender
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
                <Link
                  href="/forgot-password"
                  className="text-[13px] font-medium leading-4 text-accent transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Forgot password?
                </Link>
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

        </div>

        {serverError && (
          <p role="alert" className="mt-4 text-sm leading-5 text-error">
            {serverError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || (isSignup && !isSignupComplete)}
          className={`btn-primary flex h-[50px] w-full items-center justify-center gap-2 ${buttonRadiusClassName} text-base font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${
            isSignup ? "mt-4" : "mt-3 lg:mt-[18px]"
          }`}
        >
          {isSubmitting && <LoadingSpinner />}
          {isSubmitting ? "Please wait..." : formCopy.submit}
        </button>

        {isSignup && (
          <p className="mt-6 text-center text-xs leading-5 text-text-muted/60">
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
      </form>

      <p
        className={`text-center text-sm leading-5 text-text-muted ${
          isSignup ? "mt-6" : "mt-3 lg:mt-[22px]"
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

    </section>
  );
}
