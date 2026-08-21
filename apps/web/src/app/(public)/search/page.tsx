import type { Metadata } from "next";
import {
  SearchResultsPage,
} from "@/components/search/search-results-page";
import type { SearchTab } from "@/lib/fixtures/search-results";

export const metadata: Metadata = {
  title: "Search | bookween",
  description: "Search articles, writers, and tags on bookween.",
};

const validTabs: SearchTab[] = ["articles", "writers", "tags"];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SearchRoute({
  searchParams,
}: PageProps<"/search">) {
  const params = await searchParams;
  // Empty (not the fixture era's hardcoded "letter writing") shows the most
  // recent real articles/writers/tags — see searchArticles/searchWriters/
  // searchTags in src/server/search.ts, which all treat "" as "no filter".
  const query = getParam(params.q) ?? "";
  const tabParam = getParam(params.tab);
  const tab = validTabs.includes(tabParam as SearchTab)
    ? (tabParam as SearchTab)
    : "articles";

  return <SearchResultsPage initialQuery={query} initialTab={tab} />;
}
