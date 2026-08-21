import type { AvatarColor } from "@/lib/types";

export const colorClass: Record<AvatarColor, string> = {
  1: "bg-avatar-1",
  2: "bg-avatar-2",
  3: "bg-avatar-3",
  4: "bg-avatar-4",
  5: "bg-avatar-5",
  6: "bg-avatar-6",
  7: "bg-avatar-7",
  8: "bg-avatar-8",
  9: "bg-avatar-9",
  10: "bg-avatar-10",
  11: "bg-avatar-11",
  12: "bg-avatar-12",
};

const sizeClass = {
  xxs: "size-[22px] text-[8px]",
  xs: "size-[30px] text-[9px]",
  sm: "size-8 text-xs",
  md: "size-9 text-sm",
} as const;

export function Avatar({
  initials,
  color,
  size = "md",
}: {
  initials: string;
  color: AvatarColor;
  size?: keyof typeof sizeClass;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-text ${colorClass[color]} ${sizeClass[size]}`}
    >
      {initials}
    </span>
  );
}
