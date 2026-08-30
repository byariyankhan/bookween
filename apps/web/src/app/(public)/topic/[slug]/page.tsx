import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HubLinkRow, TaxonomyHub } from "@/components/taxonomy/taxonomy-hub";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { getPublishedPostsForTopic, getTopicPage } from "@/server/taxonomy-pages";

// A topic hub: /topic/{slug}. Finer than a category — this is what a reader
// searching for a subject rather than an article actually types.
export const dynamic = "force-dynamic";

function describe(label: string): string {
  return `Articles about ${label}, written by verified writers on Bookween.`;
}

export async function generateMetadata({
  params,
}: PageProps<"/topic/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const topic = await getTopicPage(slug);
  if (!topic) return { title: "Topic not found", robots: { index: false, follow: false } };
  return {
    title: topic.label,
    description: describe(topic.label),
    alternates: { canonical: `/topic/${encodeURIComponent(topic.slug)}` },
    openGraph: { title: topic.label, description: describe(topic.label), type: "website" },
  };
}

export default async function TopicPage({ params }: PageProps<"/topic/[slug]">) {
  const { slug } = await params;
  const topic = await getTopicPage(slug);
  if (!topic) notFound();

  const posts = await getPublishedPostsForTopic(topic.slug);
  const url = `${PUBLIC_SITE_URL}/topic/${encodeURIComponent(topic.slug)}`;

  const crumbs = [
    { "@type": "ListItem", position: 1, name: "Bookween", item: PUBLIC_SITE_URL },
    ...(topic.primaryLabel
      ? [
          {
            "@type": "ListItem",
            position: 2,
            name: topic.primaryLabel,
            item: `${PUBLIC_SITE_URL}/category/${encodeURIComponent(topic.primarySlug)}`,
          },
        ]
      : []),
    {
      "@type": "ListItem",
      position: topic.primaryLabel ? 3 : 2,
      name: topic.label,
      item: url,
    },
  ];

  const jsonLd = JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: topic.label,
      description: describe(topic.label),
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
    },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs },
  ]).replaceAll("<", "\\u003c");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <TaxonomyHub
        eyebrow={
          topic.primaryLabel ? (
            <Link
              href={`/category/${encodeURIComponent(topic.primarySlug)}`}
              className="transition-colors hover:text-accent-bright"
            >
              {topic.primaryLabel}
            </Link>
          ) : (
            "Topic"
          )
        }
        title={topic.label}
        description={describe(topic.label)}
        posts={posts}
        emptyMessage="Nothing published under this topic yet."
        crossLinks={
          topic.primaryLabel ? (
            <HubLinkRow>
              <Link
                href={`/category/${encodeURIComponent(topic.primarySlug)}`}
                className="rounded-pill bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text"
              >
                All of {topic.primaryLabel}
              </Link>
            </HubLinkRow>
          ) : null
        }
      />
    </>
  );
}
