import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function base(props: IconProps) {
  return {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    ...props,
  };
}

export function BookIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 5.5C4 4.67 4.67 4 5.5 4H11a1 1 0 0 1 1 1v15a1 1 0 0 0-1-1H5.5A1.5 1.5 0 0 1 4 17.5v-12Z" />
      <path d="M20 5.5c0-.83-.67-1.5-1.5-1.5H13a1 1 0 0 0-1 1v15a1 1 0 0 1 1-1h5.5a1.5 1.5 0 0 0 1.5-1.5v-12Z" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.35-4.35" />
    </svg>
  );
}

export function GridIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
    </svg>
  );
}

export function EnvelopeIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 18"
      fill="currentColor"
      {...props}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2.5 0h19A2.5 2.5 0 0 1 24 2.5v13a2.5 2.5 0 0 1-2.5 2.5h-19A2.5 2.5 0 0 1 0 15.5v-13A2.5 2.5 0 0 1 2.5 0Zm.9 2.2L12 9l8.6-6.8H3.4Z"
      />
    </svg>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="none"
      {...props}
    >
      <path
        fill="currentColor"
        d="M11 0H9C5 .6 2 4.3 2 8.5V14l-2 3h20l-2-3V8.5C18 4.3 15 .6 11 0Z"
      />
      <path
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        d="M6.2 17a3.8 3.8 0 0 0 7.6 0"
      />
    </svg>
  );
}

export function BookmarkFilledIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 18 25"
      fill="currentColor"
      {...props}
    >
      <path d="M0 1c0-.55.45-1 1-1h16c.55 0 1 .45 1 1v24l-9-5.5L0 25V1Z" />
    </svg>
  );
}

export function PersonIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <ellipse cx="12" cy="8.6" rx="4.3" ry="4.3" />
      <ellipse cx="12" cy="23.5" rx="8.6" ry="7" />
    </svg>
  );
}

export function NoticeIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M7 4.5h10A1.5 1.5 0 0 1 18.5 6v13L12 15.8 5.5 19V6A1.5 1.5 0 0 1 7 4.5Z" />
      <path d="M9 8h6" />
      <path d="M9 11h4" />
    </svg>
  );
}

export function BookmarkIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M6.5 4.5A1.5 1.5 0 0 1 8 3h8a1.5 1.5 0 0 1 1.5 1.5V21l-6.5-4-6.5 4V4.5Z" />
    </svg>
  );
}

export function PencilIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 14 14"
      fill="currentColor"
      {...props}
    >
      <path d="M14 1 12 0h-2L0 10v3l1 1h3l10-10V2Z" />
    </svg>
  );
}

export function DotsIcon(props: IconProps) {
  return (
    <svg {...base(props)} strokeWidth={0} fill="currentColor">
      <circle cx="12" cy="5.5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="18.5" r="1.6" />
    </svg>
  );
}

export function DotsHorizontalIcon(props: IconProps) {
  return (
    <svg {...base(props)} strokeWidth={0} fill="currentColor">
      <circle cx="5.5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="18.5" cy="12" r="1.6" />
    </svg>
  );
}

export function UserPlusIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="9.5" cy="8" r="3.5" />
      <path d="M3.5 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M18.5 8v6M15.5 11h6" />
    </svg>
  );
}

export function CrownIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m3 8 4 4 5-6 5 6 4-4-1.5 10h-15L3 8Z" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </svg>
  );
}

export function MapPinIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M20 10.2c0 5.3-8 10.3-8 10.3s-8-5-8-10.3a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}

export function ShareNodesIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="18" cy="5.5" r="2.1" />
      <circle cx="6" cy="12" r="2.1" />
      <circle cx="18" cy="18.5" r="2.1" />
      <path d="m7.9 11 8.1-4.3" />
      <path d="m7.9 13 8.1 4.3" />
    </svg>
  );
}

export function MonetizationIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8" />
      <path d="M14.6 9.2c-.5-.6-1.3-1-2.5-1-1.4 0-2.4.7-2.4 1.8 0 2.7 5.1 1.2 5.1 4 0 1.2-1.1 2-2.7 2-1.2 0-2.2-.4-2.9-1.2M12.1 6.7v10.6" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m5 12.5 4.2 4.2L19 7" />
    </svg>
  );
}

export function XIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m7 7 10 10" />
      <path d="M17 7 7 17" />
    </svg>
  );
}

export function FlagIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M5 21V4h13l-3 4 3 4H5" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M5.5 7.5h13" />
      <path d="M9 7.5V5.8c0-.7.6-1.3 1.3-1.3h3.4c.7 0 1.3.6 1.3 1.3v1.7" />
      <path d="m7 7.5.8 12h8.4l.8-12" />
      <path d="M10.2 11v5" />
      <path d="M13.8 11v5" />
    </svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 1.8" />
    </svg>
  );
}

export function VerificationBadgeIcon(props: IconProps) {
  return (
    <svg {...base(props)} strokeWidth={0} fill="currentColor">
      <path d="m12 2 1.8 3.1 3.5-.2.2 3.5 3.1 1.8-2 2.9 2 2.9-3.1 1.8-.2 3.5-3.5-.2L12 22l-1.8-3.1-3.5.2-.2-3.5-3.1-1.8 2-2.9-2-2.9 3.1-1.8.2-3.5 3.5.2L12 2Z" />
      <path
        d="m8.8 12.1 2.1 2.1 4.3-4.5"
        fill="none"
        stroke="var(--color-surface)"
        strokeWidth={1.8}
      />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 5l6 8H6l6-8Z" />
    </svg>
  );
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 19L6 11h12l-6 8Z" />
    </svg>
  );
}

export function MessageCircleIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.6-.8L4 20l1.1-4a8 8 0 0 1-.9-3.8 8.4 8.4 0 0 1 8.6-8.1 8.3 8.3 0 0 1 8.2 7.4Z" />
      <path d="M8.5 11.5h7" />
      <path d="M8.5 14.5h4.2" />
    </svg>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M7 17L17 7" />
      <path d="M9 7h8v8" />
    </svg>
  );
}

export function OpenBookIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 6.2c-1.6-1.3-4-2-6.5-2A1.5 1.5 0 0 0 4 5.7v11.6c0 .5.4.9.9.8 2.4-.2 4.7.4 6.3 1.7" />
      <path d="M12 6.2c1.6-1.3 4-2 6.5-2A1.5 1.5 0 0 1 20 5.7v11.6c0 .5-.4.9-.9.8-2.4-.2-4.7.4-6.3 1.7" />
      <path d="M12 6.2v13.6" />
    </svg>
  );
}

const bookPageCurves = [
  { left: 50, right: 90 },
  { left: 45, right: 95 },
  { left: 55, right: 85 },
] as const;

export function BookPagesIcon({
  variant = 0,
  ...props
}: IconProps & { variant?: 0 | 1 | 2 }) {
  const { left, right } = bookPageCurves[variant];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 140 90"
      fill="none"
      {...props}
    >
      <path
        d={`M 70 4 C 70 4 ${left} 0 10 0 C 5 0 2 1 0 3 L 0 87 C 2 86 5 85 10 85 C ${left} 85 70 90 70 90 L 70 4 Z`}
        fill="currentColor"
        fillOpacity={0.08}
        stroke="currentColor"
        strokeWidth={2}
      />
      <path
        d={`M 70 4 C 70 4 ${right} 0 130 0 C 135 0 138 1 140 3 L 140 87 C 138 86 135 85 130 85 C ${right} 85 70 90 70 90 L 70 4 Z`}
        fill="currentColor"
        fillOpacity={0.08}
        stroke="currentColor"
        strokeWidth={2}
      />
      <line x1="70" y1="2" x2="70" y2="88" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="8.3" r="3.3" />
      <path d="M5 20c0-3.5 3.1-6.2 7-6.2s7 2.7 7 6.2" />
    </svg>
  );
}

export function UsersIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19c0-3.1 2.5-5.4 5.5-5.4s5.5 2.3 5.5 5.4" />
      <path d="M16.4 5.7a3 3 0 0 1 0 5.7" />
      <path d="M18.4 13.9c1.5.8 2.4 2.5 2.4 4.4" />
    </svg>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </svg>
  );
}

export function EyeOffIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3 3l18 18" />
      <path d="M9.4 5.5A9.8 9.8 0 0 1 12 5c6.1 0 9.5 7 9.5 7a15.2 15.2 0 0 1-2.1 3" />
      <path d="M14.1 14.2A2.8 2.8 0 0 1 9.8 10" />
      <path d="M6.2 7.4A16 16 0 0 0 2.5 12s3.4 6 9.5 6a9.7 9.7 0 0 0 4.2-.9" />
    </svg>
  );
}

export function HeartIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M20.8 8.7c0 5.2-8.8 10.1-8.8 10.1S3.2 13.9 3.2 8.7A4.5 4.5 0 0 1 11 5.6L12 6.8l1-1.2a4.5 4.5 0 0 1 7.8 3.1Z" />
    </svg>
  );
}

export function ShieldCheckIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3.5 19 6v5.5c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V6l7-2.5Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function filledBase(viewBox: string, props: IconProps) {
  return {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox,
    fill: "currentColor",
    ...props,
  };
}

export function GearIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.3 13.5a1.7 1.7 0 0 0 .3 1.9l.1.1-2.2 2.2-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-3v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1-2.2-2.2.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1h-.2v-3h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 2.2-2.2.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h3v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.2 2.2-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v3h-.2a1.7 1.7 0 0 0-1.6 1Z" />
    </svg>
  );
}

export function HelpCircleIcon(props: IconProps) {
  return (
    <svg {...filledBase("0 0 18 18", props)}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M9 0C4.03 0 0 4.03 0 9C0 13.97 4.03 18 9 18C13.97 18 18 13.97 18 9C18 4.03 13.97 0 9 0Z M9 16C5.13 16 2 12.87 2 9C2 5.13 5.13 2 9 2C12.87 2 16 5.13 16 9C16 12.87 12.87 16 9 16Z M9 13C8.45 13 8 13.45 8 14C8 14.55 8.45 15 9 15C9.55 15 10 14.55 10 14C10 13.45 9.55 13 9 13Z M9.5 5L8.5 5C7.12 5 6 6.12 6 7.5L8 7.5C8 7.22 8.22 7 8.5 7L9.5 7C9.78 7 10 7.22 10 7.5C10 7.78 9.78 8 9.5 8L8.5 8L8.5 10.5L10 10.5L10 9.72C11.19 9.23 12 8.05 12 7.5C12 6.12 10.88 5 9.5 5Z"
      />
    </svg>
  );
}

export function InfoCircleIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 10.5V16" />
      <path d="M12 7.6h.01" />
    </svg>
  );
}

export function LightbulbIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8.2 15.8h7.6" />
      <path d="M9.4 19h5.2" />
      <path d="M8.1 12.8c-1.1-1-1.8-2.3-1.8-4A5.7 5.7 0 0 1 12 3.2a5.7 5.7 0 0 1 5.7 5.6c0 1.7-.7 3-1.8 4-.7.7-1.1 1.4-1.2 2.2H9.3c-.1-.8-.5-1.5-1.2-2.2Z" />
    </svg>
  );
}

export function LogOutIcon(props: IconProps) {
  return (
    <svg {...filledBase("0 0 16 16", props)}>
      <path d="M6 0L6 2L14 2L14 14L6 14L6 16L16 16L16 0L6 0Z M4 4L0 8L4 12L4 9L12 9L12 7L4 7L4 4Z" />
    </svg>
  );
}

export function ImageIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M21 15.5l-5.5-5.5a1.5 1.5 0 0 0-2.1 0L4 19" />
    </svg>
  );
}

export function LinkIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M10 14a4.5 4.5 0 0 0 6.4.3l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4l-1.5 1.5" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4-.3L5 12.3a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5" />
    </svg>
  );
}

export function ThumbsUpIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M7 10v12" />
      <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
    </svg>
  );
}

export function ThumbsDownIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M17 14V2" />
      <path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" />
    </svg>
  );
}

// Filled, unlike this file's stroke-based default — it renders at ~10px in
// the Members Only badge, where a stroked star turns to mush.
export function StarFilledIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="none"
      {...props}
    >
      <path d="M12 2.5l2.83 6.06 6.64.8-4.9 4.55 1.28 6.56L12 17.22l-5.85 3.25 1.28-6.56-4.9-4.55 6.64-.8L12 2.5Z" />
    </svg>
  );
}

export function LockIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
      <path d="M12 14.5v2.5" />
    </svg>
  );
}
