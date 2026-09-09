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

// ── Off-grid icons, placed onto the 24x24 grid ───────────────────────────
// The four icons below are FILLED artwork with their own wrappers, drawn at
// their own natural sizes (14x14, 24x18, 18x25, 20x20). Rendered into the
// same CSS box as everything else they filled it edge to edge: measured by
// rasterising every icon and reading the painted pixels, all four came out
// at 24 units against the rest of the set's median of 18 — a third too
// large. In the account menu the pencil sat at 24 beside neighbours at
// 17-20, which is what the founder saw.
//
// Each is now placed by a <g transform> inside a standard 0 0 24 24 box
// rather than redrawn. That matters: the artwork is untouched, so a pencil
// cannot stop looking like a pencil — only the window onto it changes. The
// scale values were solved numerically against the rasteriser until the
// PAINTED extent landed on 18.00, because getBBox() ignores stroke width
// and an analytic answer was wrong twice before the pixels settled it.
//
// A transform scales stroke with it, so BellIcon's stroked clapper carries
// a pre-divided strokeWidth to come out at the set's 1.75.
export function EnvelopeIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <g transform="translate(3 5.25) scale(0.75)">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M2.5 0h19A2.5 2.5 0 0 1 24 2.5v13a2.5 2.5 0 0 1-2.5 2.5h-19A2.5 2.5 0 0 1 0 15.5v-13A2.5 2.5 0 0 1 2.5 0Zm.9 2.2L12 9l8.6-6.8H3.4Z"
        />
      </g>
    </svg>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      {...props}
    >
      <g transform="translate(3.8 3.025) scale(0.8204)">
        <path
          fill="currentColor"
          d="M11 0H9C5 .6 2 4.3 2 8.5V14l-2 3h20l-2-3V8.5C18 4.3 15 .6 11 0Z"
        />
        <path
          stroke="currentColor"
          strokeWidth={2.1331}
          strokeLinecap="round"
          d="M6.2 17a3.8 3.8 0 0 0 7.6 0"
        />
      </g>
    </svg>
  );
}

export function BookmarkFilledIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <g transform="translate(5.5 3) scale(0.72)">
        <path d="M0 1c0-.55.45-1 1-1h16c.55 0 1 .45 1 1v24l-9-5.5L0 25V1Z" />
      </g>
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

/**
 * The Write mark — the site's own pencil, drawn as a line rather
 * than a solid.
 *
 * It was the only SOLID glyph in a set of outlines, so at the same measured
 * size it still read heavier than every neighbour: 27% of its box in ink
 * against a stroked median of 20%. In the account menu that made "My Drafts"
 * look larger than the eleven rows around it even after the sizes matched,
 * which is the founder's second look at the same screen (2026-09-09).
 *
 * The SILHOUETTE is unchanged — this is the same path, stroked instead of
 * filled, so the pencil is still this site's pencil and not a stock one. A
 * stroke centred on the path adds half its width to each edge, so the scale
 * comes down to 1.1607 (14 units + 1.75 of stroke = the set's 18) and the
 * stroke is pre-divided by that scale to come out at 1.75 painted.
 */
export function PencilIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <g transform="translate(3.875 3.875) scale(1.1607)" strokeWidth={1.5077}>
        <path d="M14 1 12 0h-2L0 10v3l1 1h3l10-10V2Z" />
        {/* The ferrule. A filled pencil reads as one at any size; the same
            shape in line alone is a bar until the tip is separated from the
            body, which is the mark every stroked pencil in the wild has. */}
        <path d="M2.4 7.6 6.4 11.6" />
      </g>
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

// Drawn on a 10-unit span where the set draws on ~18, so it painted 11.8
// against a median of 18 — and it sits at the SAME size-5 as BookmarkIcon
// (19.8) in the article's two-button action group, which made the share
// glyph read as 40% smaller than the bookmark beside it. Placed rather than
// redrawn, like the four above; the stroke is pre-divided by the scale so
// it still renders at the set's 1.75.
// The mobile bottom nav's Home tab. It lived as an inline <svg> in
// mobile-bottom-nav.tsx at viewBox 0 0 19 20, so it filled its box and
// painted 22px in a row whose other four tabs paint 15-17 — the largest
// thing in the row, and the same fault as the four above. Moved into the
// set so the grid check covers it, and placed by transform like the rest.
export function HomeIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <g transform="translate(3.45 3) scale(0.9)">
        <path d="M11 0.5C10.6 0.18 10.05 0 9.5 0C8.95 0 8.4 0.18 8 0.5L0.5 6.75C0.18 7.02 0 7.4 0 7.8V18C0 18.55 0.2 19.05 0.59 19.41C0.97 19.78 1.47 20 2 20H6.5C7.05 20 7.5 19.55 7.5 19V13.5C7.5 13.22 7.72 13 8 13H11C11.28 13 11.5 13.22 11.5 13.5V19C11.5 19.55 11.95 20 12.5 20H17C17.53 20 18.03 19.78 18.41 19.41C18.8 19.05 19 18.55 19 18V7.8C19 7.4 18.82 7.02 18.5 6.75Z" />
      </g>
    </svg>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <g transform="translate(-7.55 -7.55) scale(1.6296)" strokeWidth={1.0739}>
        <path d="M7 17L17 7" />
        <path d="M9 7h8v8" />
      </g>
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


export function ShieldCheckIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3.5 19 6v5.5c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V6l7-2.5Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function FileTextIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </svg>
  );
}

export function GearIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.3 13.5a1.7 1.7 0 0 0 .3 1.9l.1.1-2.2 2.2-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-3v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1-2.2-2.2.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1h-.2v-3h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 2.2-2.2.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h3v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.2 2.2-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v3h-.2a1.7 1.7 0 0 0-1.6 1Z" />
    </svg>
  );
}

// Two more off-grid icons, and the same treatment as the four above — they
// were missed because they are the only pair that appears nowhere but the
// account menu, so nothing else on a screen was there to be measured
// against. Rasterised at 20px they painted 20.0 of 20 where the set's median
// paints 15.0: a third too large, side by side with twelve neighbours that
// are not. That is the "big and small" the founder is looking at.
//
// Placed, not redrawn. The help circle is 18 units of artwork, so it lands on
// the set's 18.00 with no scaling at all — only the window changes.
export function HelpCircleIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <g transform="translate(3 3)">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M9 0C4.03 0 0 4.03 0 9C0 13.97 4.03 18 9 18C13.97 18 18 13.97 18 9C18 4.03 13.97 0 9 0Z M9 16C5.13 16 2 12.87 2 9C2 5.13 5.13 2 9 2C12.87 2 16 5.13 16 9C16 12.87 12.87 16 9 16Z M9 13C8.45 13 8 13.45 8 14C8 14.55 8.45 15 9 15C9.55 15 10 14.55 10 14C10 13.45 9.55 13 9 13Z M9.5 5L8.5 5C7.12 5 6 6.12 6 7.5L8 7.5C8 7.22 8.22 7 8.5 7L9.5 7C9.78 7 10 7.22 10 7.5C10 7.78 9.78 8 9.5 8L8.5 8L8.5 10.5L10 10.5L10 9.72C11.19 9.23 12 8.05 12 7.5C12 6.12 10.88 5 9.5 5Z"
        />
      </g>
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

/** 16 units of artwork onto the set's 18: 18/16 = 1.125, centred by 3. */
export function LogOutIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <g transform="translate(3 3) scale(1.125)">
        <path d="M6 0L6 2L14 2L14 14L6 14L6 16L16 16L16 0L6 0Z M4 4L0 8L4 12L4 9L12 9L12 7L4 7L4 4Z" />
      </g>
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
