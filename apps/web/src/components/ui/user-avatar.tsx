import { getInitials } from "@/lib/user-display";

export function UserAvatar({
  name,
  image,
  className = "",
}: {
  name: string;
  image?: string | null;
  className?: string;
}) {
  const base =
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent/35 font-semibold text-text";

  if (image) {
    return (
      <span className={`${base} ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL, not a next/image-managed asset */}
        <img src={image} alt="" className="size-full object-cover" />
      </span>
    );
  }

  return <span className={`${base} ${className}`}>{getInitials(name)}</span>;
}
