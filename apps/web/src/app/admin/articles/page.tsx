import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ArticleAdminActions } from "@/components/admin/article-admin-actions";
import { FileTextIcon, OpenBookIcon, PencilIcon, StarFilledIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { colorForId, formatShortDate } from "@/lib/feed-format";
import { LANGUAGES } from "@/lib/languages";
import { publicArticleUrl, publicProfileUrl } from "@/lib/public-site";
import { getInitials } from "@/lib/user-display";
import { requireAdminPage } from "@/server/admin-auth";
import {
  ADMIN_ARTICLES_PAGE_SIZE,
  getArticleStats,
  listAdminArticles,
  type AdminArticleStatus,
} from "@/server/article-admin";
import { getTaxonomyLabelMap } from "@/server/taxonomy";

export const metadata: Metadata = { title: "Articles", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TABS: { status: AdminArticleStatus; label: string }[] = [
  { status: "all", label: "All" },
  { status: "published", label: "Published" },
  { status: "members", label: "Members Only" },
  { status: "drafts", label: "Drafts" },
];

const LANGUAGE_LABELS = new Map<string, string>(
  LANGUAGES.map((language) => [language.id, language.label]),
);

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// The Articles screen — the one nav item from the Figma dashboard design
// that never had a frame or an implementation. Built on the established
// admin conventions (stat cards, pill tabs, rounded table, numbered
// pagination) with every number a real query: the full post table (drafts
// included — this is the founder's view of everything on the platform, not
// the public feed), live view/like/comment counts, title/author search via
// the page header's own box, open-on-bookween links, and a Remove action
// running the full content-removal cascade with an author notification.
export default async function AdminArticlesPage({ searchParams }: PageProps<"/admin/articles">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  const query = getParam(params.q)?.trim() || undefined;
  const statusParam = getParam(params.status);
  const status: AdminArticleStatus = TABS.some((tab) => tab.status === statusParam)
    ? (statusParam as AdminArticleStatus)
    : "all";
  const page = Number.parseInt(getParam(params.page) ?? "1", 10) || 1;

  const [{ articles, total, pageCount }, stats, labelMap] = await Promise.all([
    listAdminArticles({ query, status, page }),
    getArticleStats(),
    getTaxonomyLabelMap(),
  ]);

  const linkFor = (nextPage: number, nextStatus: AdminArticleStatus = status) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (nextStatus !== "all") search.set("status", nextStatus);
    if (nextPage > 1) search.set("page", String(nextPage));
    const qs = search.toString();
    return `/admin/articles${qs ? `?${qs}` : ""}`;
  };

  const pageNumbers: (number | "gap")[] = [];
  for (let n = 1; n <= pageCount; n += 1) {
    if (n === 1 || n === pageCount || Math.abs(n - page) <= 1) {
      pageNumbers.push(n);
    } else if (pageNumbers[pageNumbers.length - 1] !== "gap") {
      pageNumbers.push("gap");
    }
  }
  const rangeStart = total === 0 ? 0 : (page - 1) * ADMIN_ARTICLES_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * ADMIN_ARTICLES_PAGE_SIZE, total);

  return (
    <>
      <AdminPageHeader
        title="Articles"
        searchAction="/admin/articles"
        searchPlaceholder="Search articles…"
      />
      <div className="flex flex-col gap-6 p-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Published Articles"
            value={stats.published.toLocaleString("en-US")}
            trend={`${stats.publishedLast30Days.toLocaleString("en-US")} in the last 30 days`}
            trendClass={stats.publishedLast30Days > 0 ? "text-accent" : "text-text-muted"}
            icon={<OpenBookIcon className="size-[18px]" />}
          />
          <StatCard
            label="Drafts"
            value={stats.drafts.toLocaleString("en-US")}
            trend="Unpublished, visible to their writers only"
            trendClass="text-text-muted"
            icon={<PencilIcon className="size-[18px]" />}
          />
          <StatCard
            label="Members Only"
            value={stats.members.toLocaleString("en-US")}
            trend="Published behind a membership"
            trendClass="text-text-muted"
            icon={<StarFilledIcon className="size-[18px]" />}
          />
          <StatCard
            label="Total Articles"
            value={(stats.published + stats.drafts).toLocaleString("en-US")}
            trend="Published + drafts"
            trendClass="text-text-muted"
            icon={<FileTextIcon className="size-[18px]" />}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap gap-2" aria-label="Article status">
            {TABS.map((tab) => (
              <Link
                key={tab.status}
                href={linkFor(1, tab.status)}
                className={`rounded-lg border px-4 py-2 text-[13px] transition-colors ${
                  tab.status === status
                    ? "border-accent bg-accent font-semibold text-accent-contrast"
                    : "border-admin-border bg-admin-surface font-medium text-text-muted hover:text-text"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
          {query && (
            <p className="text-[13px] text-text-muted">
              Matching &ldquo;{query}&rdquo; &middot;{" "}
              <Link href={linkFor(1)} className="text-accent hover:underline">
                clear
              </Link>
            </p>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-admin-border bg-admin-surface">
          <table className="w-full min-w-[1020px] border-collapse text-left">
            <thead>
              <tr className="border-b border-admin-border text-[13px] font-semibold text-text-muted">
                <th scope="col" className="py-3.5 pl-5 pr-4 font-semibold">Article</th>
                <th scope="col" className="w-[190px] py-3.5 pr-4 font-semibold">Author</th>
                <th scope="col" className="w-[120px] py-3.5 pr-4 font-semibold">Category</th>
                <th scope="col" className="w-[150px] py-3.5 pr-4 font-semibold">Views · Likes · Comments</th>
                <th scope="col" className="w-[110px] py-3.5 pr-4 font-semibold">Date</th>
                <th scope="col" className="w-[110px] py-3.5 pr-4 font-semibold">Status</th>
                <th scope="col" className="w-[100px] py-3.5 pr-5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {articles.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-[13px] text-text-muted">
                    {query ? "No articles match this search." : "No articles here yet."}
                  </td>
                </tr>
              )}
              {articles.map((article) => {
                const isDraft = article.publishedAt === null;
                const categorySlug = article.categoryTags[0];
                const categoryLabel = categorySlug
                  ? (labelMap.get(categorySlug) ?? categorySlug)
                  : "—";
                return (
                  <tr key={article.id} className="border-b border-admin-border align-top last:border-0">
                    <td className="max-w-0 py-3.5 pl-5 pr-4">
                      <span className="flex items-center gap-3">
                        <span
                          className="h-9 w-14 shrink-0 rounded-md border border-admin-border bg-canvas bg-cover bg-center"
                          style={
                            article.coverImageUrl
                              ? { backgroundImage: `url(${article.coverImageUrl})` }
                              : undefined
                          }
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-semibold text-text">
                            {!isDraft && article.slug ? (
                              <a
                                href={publicArticleUrl(article.slug)}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-accent"
                              >
                                {article.title.trim() || "(untitled)"}
                              </a>
                            ) : (
                              article.title.trim() || "(untitled draft)"
                            )}
                          </span>
                          <span className="block truncate text-[11px] text-text-muted">
                            {LANGUAGE_LABELS.get(article.language ?? "") ?? article.language ?? "No language yet"}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="max-w-0 truncate py-3.5 pr-4">
                      <span className="flex items-center gap-2">
                        <UserAvatar
                          image={article.authorImage}
                          name={article.authorName}
                          initials={getInitials(article.authorName)}
                          color={colorForId(article.authorId)}
                          className="size-6 text-[9px]"
                        />
                        <span className="min-w-0 truncate text-[13px] text-text">
                          {article.authorCode ? (
                            <a
                              href={publicProfileUrl(article.authorCode)}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-accent"
                            >
                              {article.authorName}
                            </a>
                          ) : (
                            article.authorName
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="py-4 pr-4 text-[13px] text-text-muted">{categoryLabel}</td>
                    <td className="py-4 pr-4 text-[13px] text-text-muted">
                      {article.viewCount.toLocaleString("en-US")} ·{" "}
                      {article.likeCount.toLocaleString("en-US")} ·{" "}
                      {article.commentCount.toLocaleString("en-US")}
                    </td>
                    <td className="py-4 pr-4 text-[13px] text-text-muted">
                      {formatShortDate(article.publishedAt ?? article.updatedAt)}
                    </td>
                    <td className="py-4 pr-4">
                      <span
                        className={`inline-flex rounded-md px-2 py-1 text-[11px] font-semibold ${
                          isDraft
                            ? "bg-admin-warning/12 text-admin-warning"
                            : article.visibility === "members"
                              ? "bg-gold/15 text-gold"
                              : "bg-accent/12 text-admin-positive"
                        }`}
                      >
                        {isDraft ? "Draft" : article.visibility === "members" ? "Members" : "Published"}
                      </span>
                    </td>
                    <td className="py-3.5 pr-5">
                      <div className="flex justify-end">
                        <ArticleAdminActions
                          articleId={article.id}
                          title={article.title}
                          isDraft={isDraft}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-text-muted">
            Showing {rangeStart}&ndash;{rangeEnd} of {total.toLocaleString("en-US")} article
            {total === 1 ? "" : "s"} &middot; {ADMIN_ARTICLES_PAGE_SIZE} per page
          </p>
          {pageCount > 1 && (
            <nav className="flex items-center gap-2" aria-label="Pagination">
              {pageNumbers.map((entry, index) =>
                entry === "gap" ? (
                  <span key={`gap-${index}`} className="px-1 text-[13px] font-semibold text-text-muted">
                    &hellip;
                  </span>
                ) : (
                  <Link
                    key={entry}
                    href={linkFor(entry)}
                    aria-current={entry === page ? "page" : undefined}
                    className={`rounded-md px-3 py-1.5 text-[13px] font-semibold ${
                      entry === page ? "bg-accent text-accent-contrast" : "text-text-muted hover:text-text"
                    }`}
                  >
                    {entry}
                  </Link>
                ),
              )}
            </nav>
          )}
        </div>

        <p className="text-xs text-text-muted">
          Every number is live at page load. Remove runs the same full deletion as moderation
          (comments, likes, bookmarks, stored images all go) and notifies the writer — it cannot be
          undone. Drafts are listed for oversight only; they are invisible on the public site.
        </p>
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  trend,
  trendClass,
  icon,
}: {
  label: string;
  value: string;
  trend: string;
  trendClass: string;
  icon: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] leading-[18px] text-text-muted">{label}</h2>
        <span className="flex items-center rounded-lg bg-accent/12 p-2 text-accent">{icon}</span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-[28px] font-bold leading-9 text-text">{value}</p>
        <p className={`text-xs font-medium leading-4 ${trendClass}`}>{trend}</p>
      </div>
    </section>
  );
}
