// The writer profile's third tab holds the writer's curated outbound
// items (books, portfolio pieces, services with external links). One
// generic "Services" label doesn't fit every profession, so the label is
// derived automatically from the writer's verified-category badge —
// founder's call over free renaming: zero setup for the writer, no junk
// labels to moderate, consistent across the site. Adding a new bucket or
// moving a category is a one-line change here.

export type WriterServiceItem = {
  id: string;
  title: string;
  url: string;
  coverImageUrl: string | null;
};

export const MAX_WRITER_SERVICES = 12;
export const MAX_SERVICE_TITLE_LENGTH = 100;
export const MAX_SERVICE_URL_LENGTH = 2048;

const BOOKS_CATEGORIES = new Set(["author"]);
const PORTFOLIO_CATEGORIES = new Set([
  "designer",
  "photographer",
  "filmmaker",
  "video-editor",
]);

export function servicesTabLabel(categorySlug: string): string {
  if (BOOKS_CATEGORIES.has(categorySlug)) return "Books";
  if (PORTFOLIO_CATEGORIES.has(categorySlug)) return "Portfolio";
  return "Services";
}

// The add-button copy follows the RESOLVED tab label (auto mapping or the
// admin's per-category override from the dashboard) — a custom label gets
// the neutral "Add Item".
export function addServiceLabel(tabLabel: string): string {
  if (tabLabel === "Books") return "Add Book";
  if (tabLabel === "Portfolio") return "Add Portfolio Item";
  if (tabLabel === "Services") return "Add Service";
  return "Add Item";
}

// Only real web destinations — anything else (javascript:, data:, a bare
// word) is rejected before it can become a clickable card.
export function normalizeServiceUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_SERVICE_URL_LENGTH) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
