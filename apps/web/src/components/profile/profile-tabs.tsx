import Link from "next/link";

export type ProfileTab = "articles" | "about" | "bookmarks";

const tabs: Array<{ id: ProfileTab; label: string }> = [
  { id: "articles", label: "Articles" },
  { id: "about", label: "About" },
  { id: "bookmarks", label: "Bookmarks" },
];

export function ProfileTabs({
  activeTab,
  username,
}: {
  activeTab: ProfileTab;
  username: string;
}) {
  const baseHref = `/@${username}`;

  return (
    <nav aria-label="Writer profile sections" className="border-b border-text-muted/10">
      <ul className="flex gap-12">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          const href = tab.id === "articles" ? baseHref : `${baseHref}?tab=${tab.id}`;

          return (
            <li key={tab.id}>
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`relative inline-flex h-[52px] items-center text-[15px] transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                  isActive
                    ? "font-semibold text-text"
                    : "font-medium text-text-muted hover:text-text"
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 h-0.5 w-full rounded-pill bg-accent" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
