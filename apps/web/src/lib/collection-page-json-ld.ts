import { PUBLIC_SITE_URL } from "@/lib/public-site";

// The schema.org CollectionPage + ItemList block a taxonomy hub emits.
// Category and topic pages built it separately, character for character;
// one builder means the two hubs cannot drift into two structured-data
// shapes. Only articles with a real slug are listed: a canonical link,
// never the /p/{id} redirect a card uses.
export function collectionPageJsonLd({
  name,
  description,
  url,
  posts,
}: {
  name: string;
  description: string;
  url: string;
  posts: { slug?: string | null; title: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url,
    isPartOf: { "@id": `${PUBLIC_SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: posts.length,
      itemListElement: posts
        .filter((post): post is typeof post & { slug: string } => Boolean(post.slug))
        .map((post, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${PUBLIC_SITE_URL}/article/${encodeURIComponent(post.slug)}`,
          name: post.title,
        })),
    },
  };
}

// `<` escaped so a user-authored title cannot close the script tag.
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}
