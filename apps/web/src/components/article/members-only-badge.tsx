import { StarFilledIcon } from "@/components/ui/icons";

// The "Membership tag" from the Figma frame (459:4) — the one shared marker
// for members-only content, shown on thumbnails (bottom-right, per the
// founder's rule) and on the locked article's cover. Two color treatments,
// both from the design file: `tag` is the standalone Membership-tag frame's
// dark warm chip, `cover` is the lighter accent-tinted chip the
// membership-post-locked frame (454:21) puts on top of a cover photo.
export function MembersOnlyBadge({ variant = "tag" }: { variant?: "tag" | "cover" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[10px] font-bold uppercase leading-none text-accent ${
        variant === "cover"
          ? "border-accent bg-accent/[0.13] backdrop-blur-[2px]"
          : "border-accent/40 bg-[#1e1810]"
      }`}
    >
      <StarFilledIcon className="size-2.5" aria-hidden="true" />
      Members Only
    </span>
  );
}
