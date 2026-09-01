"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClockIcon,
  CrownIcon,
  FileTextIcon,
  FlagIcon,
  GearIcon,
  GridIcon,
  LightbulbIcon,
  MonetizationIcon,
  NoticeIcon,
  OpenBookIcon,
  PencilIcon,
  ShieldCheckIcon,
  UserPlusIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { AdminLogoutButton } from "@/components/admin/admin-logout-button";

// The dashboard's persistent left rail (Figma 386:7). Icons come from the
// project's own shared set rather than the frame's exported SVGs — every
// glyph the frame draws (grid, badge, coin, flag, alert, bulb, people, pen,
// clock, gear) already exists here in the app's stroke-and-currentColor
// language, so importing near-duplicates would fork the icon system for one
// screen.
// The admin identity is an email, not a person's name, so the shared
// getInitials (first letter of first + last word) would yield a single
// letter. Two letters off the local part reads better in the 40px circle.
function initialsFromEmail(email: string): string {
  const local = email.split("@")[0].replace(/[^a-zA-Z0-9]/g, "");
  return (local.slice(0, 2) || "AD").toUpperCase();
}

type NavItem = { href: string; label: string; icon: typeof GridIcon; exact?: boolean };

// Only routes that actually exist are linked — and with Articles and
// Team & Access (2026-08-26), every nav item the dashboard design called
// for now has a real screen behind it.
const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Overview", icon: GridIcon, exact: true },
  { href: "/admin/verification", label: "Verification Requests", icon: ShieldCheckIcon },
  { href: "/admin/verification/categories", label: "Verification Categories", icon: PencilIcon },
  { href: "/admin/categories", label: "Categories", icon: FileTextIcon },
  { href: "/admin/articles", label: "Articles", icon: OpenBookIcon },
  { href: "/admin/monetization", label: "Payouts & Rewards", icon: MonetizationIcon },
  { href: "/admin/memberships", label: "Memberships", icon: CrownIcon },
  { href: "/admin/reports", label: "Reported Content", icon: FlagIcon },
  { href: "/admin/tickets", label: "Problem Reports", icon: NoticeIcon },
  { href: "/admin/feature-requests", label: "Feature Requests", icon: LightbulbIcon },
  { href: "/admin/feed", label: "Feed Quality", icon: ClockIcon },
  { href: "/admin/users", label: "Users", icon: UsersIcon },
  { href: "/admin/team", label: "Team & Access", icon: UserPlusIcon },
  { href: "/admin/audit", label: "Audit Log", icon: FileTextIcon },
  { href: "/admin/settings", label: "Settings", icon: GearIcon },
];

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();

  // Longest-match wins, so /admin/verification/categories doesn't also light
  // up /admin/verification. /admin itself is exact — every route starts with it.
  const activeHref = NAV_ITEMS.filter((item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`),
  )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <aside className="flex h-screen w-[240px] shrink-0 flex-col justify-between border-r border-admin-border bg-admin-sidebar">
      <div className="flex min-h-0 flex-col">
        <div className="flex items-center gap-2 p-6">
          <span className="flex items-center rounded-lg bg-accent p-2 text-accent-contrast">
            <OpenBookIcon className="size-5" />
          </span>
          <span className="text-[20px] font-extrabold text-text">Bookween</span>
        </div>

        <nav className="flex min-h-0 flex-col gap-1 overflow-y-auto p-3">
          {NAV_ITEMS.map((item) => {
            const isActive = item.href === activeHref;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg py-2.5 pr-4 text-[13px] transition-colors ${
                  isActive
                    ? "border-l-[3px] border-accent bg-accent/12 pl-[13px] font-semibold text-text"
                    : "pl-4 text-body hover:bg-accent/8 hover:text-text"
                }`}
              >
                <Icon className={`size-[18px] shrink-0 ${isActive ? "text-text" : "text-text-muted"}`} />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-3 border-t border-admin-border p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-accent/60 bg-accent/35 text-[13px] font-bold text-text">
            {initialsFromEmail(email)}
          </span>
          {/* The identity block gets the whole row — squeezing a Log out
              control in beside it truncated both the label and the address at
              this 240px width. */}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-[13px] font-semibold leading-[18px] text-text">Dashboard admin</span>
            <span className="truncate text-[11px] text-text-muted" title={email}>
              {email}
            </span>
          </div>
        </div>
        <AdminLogoutButton className="w-full rounded-lg border border-admin-border py-2 text-center hover:border-text-muted" />
      </div>
    </aside>
  );
}
