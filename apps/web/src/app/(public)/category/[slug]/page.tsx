import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HubLinkRow, TaxonomyHub } from "@/components/taxonomy/taxonomy-hub";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { getCategoryPage, getPublishedPostsInCategory } from "@/server/taxonomy-pages";

// A category hub: /category/{slug}. One of the ten subjects the site files
// writing under, as a page a search engine can actually land on.
export const dynamic = "force-dynamic";

function describe(label: string): string {
  return `Long-form writing on ${label} from verified writers on Bookween.`;
}

export async function generateMetadata({
  params,
}: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryPage(slug);
  if (!category) {
    return { title: "Category not found", robots: { index: false, follow: false } };
  }
  return {
    title: category.label,
    description: describe(category.label),
    alternates: { canonical: `/category/${encodeURIComponent(category.slug)}` },
    openGraph: {
      title: category.label,
      description: describe(category.label),
      type: "website",
    },
  };
}

export default async function CategoryPage({ params }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const category = await getCategoryPage(slug);
  // A deactivated or unknown category is not a browsable subject. 404 rather
  // than an empty hub — see the reasoning in server/taxonomy-pages.ts.
  if (!category) notFound();

  const posts = await getPublishedPostsInCategory(category.slug);
  const url = `${PUBLIC_SITE_URL}/category/${encodeURIComponent(category.slug)}`;

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: category.label,
    description: describe(category.label),
    url,
    isPartOf: { "@id": `${PUBLIC_SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: posts.length,
      // Only articles with a real slug: a canonical link, never the
      // /p/{id} redirect a card uses.
      itemListElement: posts
        .filter((post): post is typeof post & { slug: string } => Boolean(post.slug))
        .map((post, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${PUBLIC_SITE_URL}/article/${encodeURIComponent(post.slug)}`,
          name: post.title,
        })),
    },
  }).replaceAll("<", "\\u003c");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <TaxonomyHub
        eyebrow="Category"
        title={category.label}
        description={describe(category.label)}
        posts={posts}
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
