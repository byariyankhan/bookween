import type { ButtonHTMLAttributes } from "react";

// The primary action on an auth or onboarding screen — Figma 236:107 on
// mobile, 857:2 on desktop: 48px tall on the mobile frames and 52px on the
// desktop ones, 12px radius, and a vertical accent gradient rather than the
// flat accent used elsewhere in the app — the two tokens are named so the
// gradient cannot drift from the button colour it starts at.
export function FormButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`flex h-12 w-full items-center justify-center rounded-control bg-gradient-to-b from-accent to-accent-gradient-to text-[15px] font-bold text-accent-contrast shadow-[0_10px_12px_rgba(15,107,87,0.2)] transition-opacity hover:opacity-95 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-60 lg:h-[52px] ${className}`}
    >
      {children}
    </button>
  );
}
