import Link from "next/link";
import { MembershipStatusPill } from "@/components/memberships/membership-parts";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WriterBadge } from "@/components/verification/writer-badge";
import { formatUsdCents } from "@/lib/currency";

// The row 08.01 (631:23) and 08.06 (608:25) both draw: a 40px avatar, a
// name, a line of meta, a status pill, and a chevron into the screen that
// manages it. One component — the reader's list and the writer's list
// differ in what the meta line says, not in what a membership looks like.
export function MembershipRow({
  href,
  name,
  image,
  badgeSlug,
  priceUsdCents,
  meta,
  status,
}: {
  // null when there is nowhere to go — the writer's list has no per-member
  // screen, so those rows are not links rather than links that 404.
  href: string | null;
  name: string;
  image: string | null;
  badgeSlug?: string | null;
  // null on the writer's own list, where one price applies to everyone and
  // is already printed in the stat row above.
  priceUsdCents: number | null;
  meta: string;
  status: "active" | "canceled";
}) {
  const body = (
    <>
      <UserAvatar name={name} image={image} className="size-10 shrink-0 text-[13px]" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold text-text">{name}</span>
          <WriterBadge slug={badgeSlug ?? null} className="size-3.5 shrink-0" />
        </span>
        <span className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {priceUsdCents !== null && (
            <span className="text-[11px] font-bold text-text">
              {formatUsdCents(priceUsdCents)}/mo
            </span>
          )}
          <span className="text-[10px] text-text-muted">{meta}</span>
        </span>
      </span>
      <MembershipStatusPill status={status} />
      {href && (
        <span aria-hidden="true" className="shrink-0 text-lg leading-none text-text-muted">
          &rsaquo;
        </span>
      )}
    </>
  );

  const shell = "flex items-center gap-3 rounded-card border border-border bg-card p-3";

  if (!href) {
    return <li className={shell}>{body}</li>;
  }

  return (
    <li>
      <Link
        href={href}
        className={`${shell} transition-colors hover:border-surface-hover focus-visible:ring-2 focus-visible:ring-accent`}
      >
        {body}
      </Link>
    </li>
  );
}
