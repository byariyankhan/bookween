import { SearchIcon } from "@/components/ui/icons";

// The dashboard's top bar (Figma 386:50): page title on the left, search on
// the right. Each redesigned admin screen renders its own, so pages still
// waiting for their design pass are left untouched.
//
// The frame's placeholder reads "Search anything…", but no cross-entity admin
// search exists. Rather than ship a box that silently does nothing, this is a
// real GET form — pointed at /admin/users by default, or at the page's own
// server-side search when it has one (searchAction/searchPlaceholder, e.g.
// the Articles screen) — and the placeholder says what it actually searches.
export function AdminPageHeader({
  title,
  leading,
  accessory,
  searchAction = "/admin/users",
  searchPlaceholder = "Search users…",
  children,
}: {
  title: string;
  // Rendered before the title (detail screens' back button) and right after
  // it (a status badge) — both from the 392:4 header layout.
  leading?: React.ReactNode;
  accessory?: React.ReactNode;
  searchAction?: string;
  searchPlaceholder?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex h-[72px] shrink-0 items-center justify-between gap-4 border-b border-admin-border px-8 py-4">
      <div className="flex min-w-0 items-center gap-3">
        {leading}
        <h1 className="truncate text-[24px] font-bold leading-8 text-text">{title}</h1>
        {accessory}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {children}
        <form method="get" action={searchAction} className="hidden sm:block">
          <div className="flex w-[260px] items-center gap-2 rounded-lg border border-admin-border bg-admin-surface px-3.5 py-2 focus-within:border-accent">
            <SearchIcon className="size-4 shrink-0 text-text-muted" />
            <input
              type="search"
              name="q"
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder.replace(/…$/, "")}
              className="min-w-0 flex-1 bg-transparent text-[13px] leading-[18px] text-text outline-none placeholder:text-text-muted"
            />
          </div>
        </form>
      </div>
    </header>
  );
}
