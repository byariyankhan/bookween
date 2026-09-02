import Link from "next/link";

// One pager for every admin list. Six screens each drew their own —
// three with Previous/Next only, two with numbered pages, one with its own
// PageLink — and the three shapes had drifted a font size apart. This is
// the richest of them (Users): Previous, the numbers with gaps, Next.
// Renders nothing for a single page, so callers need no guard.

function pageNumbers(page: number, pageCount: number): (number | "gap")[] {
  const out: (number | "gap")[] = [];
  for (let n = 1; n <= pageCount; n += 1) {
    if (n === 1 || n === pageCount || Math.abs(n - page) <= 1) {
      out.push(n);
    } else if (out[out.length - 1] !== "gap") {
      out.push("gap");
    }
  }
  return out;
}

const EDGE = "rounded-md px-3 py-1.5 text-[13px] font-semibold";
const DISABLED = `cursor-not-allowed border border-admin-border text-text-faint ${EDGE}`;

export function AdminPagination({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;

  return (
    <nav className="flex items-center gap-2" aria-label="Pagination">
      {page > 1 ? (
        <Link
          href={hrefFor(page - 1)}
          className={`border border-admin-border text-text-muted hover:text-text ${EDGE}`}
        >
          Previous
        </Link>
      ) : (
        <span className={DISABLED}>Previous</span>
      )}
      {pageNumbers(page, pageCount).map((entry, index) =>
        entry === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-[13px] font-semibold text-text-muted">
            &hellip;
          </span>
        ) : (
          <Link
            key={entry}
            href={hrefFor(entry)}
            aria-current={entry === page ? "page" : undefined}
            className={`${EDGE} ${
              entry === page ? "bg-accent text-accent-contrast" : "text-text-muted hover:text-text"
            }`}
          >
            {entry}
          </Link>
        ),
      )}
      {page < pageCount ? (
        <Link
          href={hrefFor(page + 1)}
          className={`bg-accent text-accent-contrast hover:bg-accent-hover ${EDGE}`}
        >
          Next
        </Link>
      ) : (
        <span className={DISABLED}>Next</span>
      )}
    </nav>
  );
}
