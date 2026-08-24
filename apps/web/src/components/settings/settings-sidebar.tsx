"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const accountItems = [
  { href: "/settings", label: "Profile" },
  { href: "/settings/account", label: "Account" },
];

const privacyItems = [
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/data-controls", label: "Your Data & Controls" },
  { href: "/security", label: "Security" },
];

const policyItems = [
  { href: "/policies/verification", label: "Verification Policy" },
  { href: "/policies/community-guidelines", label: "Community Guidelines" },
  { href: "/policies/publishing-standards", label: "Publishing Standards" },
  { href: "/policies/moderation", label: "Moderation Policy" },
  { href: "/policies/copyright", label: "Copyright & IP" },
  { href: "/policies/appeals", label: "Appeals & Enforcement" },
  { href: "/policies/advertising", label: "Advertising & Sponsored Content" },
  { href: "/policies/monetization", label: "Monetization Policy" },
];

export function SettingsSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-[240px] shrink-0 flex-col">
      <SidebarGroup items={accountItems} pathname={pathname} />
      <SidebarGroup title="Privacy & Security" items={privacyItems} pathname={pathname} />
      <SidebarGroup title="Policies & Standards" items={policyItems} pathname={pathname} />
    </aside>
  );
}

function SidebarGroup({ title, items, pathname }: { title?: string; items: typeof accountItems; pathname: string }) {
  return (
    <section className={title ? "mt-7" : undefined}>
      {title && <h2 className="px-4 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">{title}</h2>}
      {items.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={
              isActive
                ? "border-l-[3px] border-accent bg-accent/[0.08] px-4 py-3 text-sm font-medium text-text"
                : "border-l-[3px] border-transparent px-4 py-3 text-sm text-text-muted transition-colors hover:text-text"
            }
          >
            {item.label}
          </Link>
        );
      })}
    </section>
  );
}
