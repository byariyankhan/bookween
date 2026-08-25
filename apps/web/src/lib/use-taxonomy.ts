"use client";

import { useEffect, useState } from "react";
import { PRIMARY_CATEGORIES, TOPIC_TAGS } from "@/lib/taxonomy";

export type LiveTaxonomy = {
  categories: { slug: string; label: string }[];
  topics: { slug: string; label: string; primary: string }[];
};

// The live, founder-editable content taxonomy for client-side pickers
// (editor category/topic fields, interests pickers). Fetched once from
// /api/taxonomy and cached for the page's lifetime; until it arrives the
// code-level seed lists (lib/taxonomy.ts — identical to the DB seed at
// deploy time) stand in, so pickers never render empty. Any add / rename /
// delete the founder makes on /admin/categories is reflected on the next
// page load with no deploy.
let cached: LiveTaxonomy | null = null;
let inflight: Promise<LiveTaxonomy> | null = null;

const FALLBACK: LiveTaxonomy = { categories: PRIMARY_CATEGORIES, topics: TOPIC_TAGS };

async function fetchTaxonomy(): Promise<LiveTaxonomy> {
  const response = await fetch("/api/taxonomy");
  if (!response.ok) return FALLBACK;
  const data = (await response.json()) as LiveTaxonomy;
  if (!Array.isArray(data.categories) || !Array.isArray(data.topics)) return FALLBACK;
  return data;
}

export function useTaxonomy(): LiveTaxonomy {
  const [taxonomy, setTaxonomy] = useState<LiveTaxonomy>(cached ?? FALLBACK);

  useEffect(() => {
    if (cached) return;
    let cancelled = false;
    inflight ??= fetchTaxonomy().then((data) => {
      cached = data;
      return data;
    });
    void inflight.then((data) => {
      if (!cancelled) setTaxonomy(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return taxonomy;
}
