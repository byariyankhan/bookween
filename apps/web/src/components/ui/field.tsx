"use client";

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

// The box every form control sits in (Figma 236:96): 48px tall, 12px
// radius, 16px inset, on the input surface with a hairline border. Stated
// once so an input and a select on the same screen cannot end up different
// heights — which is exactly what happened when signup carried its own
// `inputClassName` string with a `lg:rounded-pill` fork in it.
function boxClassName(hasError: boolean, extra: string) {
  return `flex h-12 w-full items-center rounded-[12px] border bg-input px-4 focus-within:border-accent ${
    hasError ? "border-error" : "border-border"
  } ${extra}`;
}

function FieldLabel({
  htmlFor,
  children,
  accessory,
}: {
  htmlFor: string;
  children: ReactNode;
  accessory?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={htmlFor} className="text-sm font-bold text-text-secondary">
        {children}
      </label>
      {accessory}
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-error">
      {message}
    </p>
  );
}

// Label + input. `error` turns the border red AND renders the message — the
// two were separate props before, so a field could show a red border with
// nothing saying why.
export function Field({
  label,
  error,
  id,
  className = "",
  trailing,
  labelAccessory,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  id: string;
  // A chevron, a show/hide toggle — anything that sits inside the box.
  trailing?: ReactNode;
  // Sits opposite the label, e.g. login's "Forgot password?".
  labelAccessory?: ReactNode;
}) {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="flex w-full flex-col gap-2">
      <FieldLabel htmlFor={id} accessory={labelAccessory}>
        {label}
      </FieldLabel>
      <div className={boxClassName(Boolean(error), className)}>
        <input
          {...props}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
        />
        {trailing}
      </div>
      <FieldError id={errorId ?? ""} message={error} />
    </div>
  );
}

// The same box around a native select, so a screen that needs one (signup's
// gender, onboarding's country and region) does not grow a second set of
// field styles.
export function SelectField({
  label,
  error,
  id,
  placeholder,
  options,
  value,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> & {
  label: string;
  error?: string;
  id: string;
  // Rendered as a disabled first option: a select has no placeholder.
  placeholder: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  value: string;
}) {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="flex w-full flex-col gap-2">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className={boxClassName(Boolean(error), "relative")}>
        <select
          {...props}
          id={id}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={`min-w-0 flex-1 appearance-none bg-transparent pr-6 text-sm outline-none ${
            value ? "text-text" : "text-text-muted"
          }`}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 10 6"
          fill="none"
          className="pointer-events-none absolute right-4 h-1.5 w-2.5 text-text-muted"
        >
          <path
            d="M1 1L5 5L9 1"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <FieldError id={errorId ?? ""} message={error} />
    </div>
  );
}
