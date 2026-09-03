import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HubLinkRow, TaxonomyHub } from "@/components/taxonomy/taxonomy-hub";
import { collectionPageJsonLd, serializeJsonLd } from "@/lib/collection-page-json-ld";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { getCategoryPage, getPublishedPostsInCategory, parseHubPage } from "@/server/taxonomy-pages";

// A category hub: /category/{slug}. One of the ten subjects the site files
// writing under, as a page a search engine can actually land on.
export const dynamic = "force-dynamic";

function describe(label: string): string {
  return `Long-form writing on ${label} from verified writers on Bookween.`;
}

function hubHref(slug: string, page: number): string {
  const base = `/category/${encodeURIComponent(slug)}`;
  return page > 1 ? `${base}?page=${page}` : base;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = parseHubPage((await searchParams).page);
  const category = await getCategoryPage(slug);
  if (!category) {
    return { title: "Category not found", robots: { index: false, follow: false } };
  }
  return {
    title: page > 1 ? `${category.label} · Page ${page}` : category.label,
    description: describe(category.label),
    // Each page is its own canonical URL — page 2 is a different list, not
    // a duplicate of page 1.
    alternates: { canonical: hubHref(category.slug, page) },
    openGraph: {
      title: category.label,
      description: describe(category.label),
      type: "website",
    },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const page = parseHubPage((await searchParams).page);
  const category = await getCategoryPage(slug);
  // A deactivated or unknown category is not a browsable subject. 404 rather
  // than an empty hub — see the reasoning in server/taxonomy-pages.ts.
  if (!category) notFound();

  const { posts, total, pageCount } = await getPublishedPostsInCategory(category.slug, page);
  // A page past the end is not a page. Page 1 of an empty hub still renders
  // its honest empty state.
  if (page > pageCount) notFound();
  const url = `${PUBLIC_SITE_URL}${hubHref(category.slug, page)}`;

  const jsonLd = serializeJsonLd(
    collectionPageJsonLd({
      name: category.label,
      description: describe(category.label),
      url,
      posts,
    }),
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <TaxonomyHub
        eyebrow="Category"
        title={category.label}
        description={describe(category.label)}
        posts={posts}
        total={total}
        page={page}
        pageCount={pageCount}
        hrefFor={(n) => hubHref(category.slug, n)}
        emptyMessage="Nothing published under this category yet."
        crossLinks={
          category.topics.length > 0 ? (
            <HubLinkRow>
              {category.topics.map((topic) => (
                <Link
                  key={topic.slug}
                  href={`/topic/${encodeURIComponent(topic.slug)}`}
                  className="rounded-pill bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text"
                >
                  {topic.label}
                </Link>
              ))}
            </HubLinkRow>
          ) : null
        }
      />
    </>
  );
}
