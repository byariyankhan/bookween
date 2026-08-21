"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/settings", label: "Profile" },
  { href: "/settings/account", label: "Account" },
];

export function SettingsSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-[240px] shrink-0 flex-col">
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
    </aside>
  );
}
