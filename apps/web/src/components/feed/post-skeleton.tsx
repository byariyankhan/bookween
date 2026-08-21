export function PostSkeleton() {
  return (
    <article
      aria-label="Loading post"
      className="overflow-hidden rounded-card bg-surface"
    >
      <div className="relative h-[200px] bg-[#372328]">
        <div className="absolute bottom-2 right-2 h-6 w-12 rounded bg-black/70" />
      </div>
      <div className="flex gap-2.5 px-3 pb-3.5 pt-3">
        <div className="size-9 shrink-0 rounded-full bg-accent/70" />
        <div className="min-w-0 flex-1">
          <div className="h-3 w-[78%] rounded-pill bg-text/80" />
          <div className="mt-2 h-3 w-[48%] rounded-pill bg-body/70" />
          <div className="mt-2 flex gap-3">
            <div className="h-2.5 w-10 rounded-pill bg-text-muted/60" />
            <div className="h-2.5 w-8 rounded-pill bg-text-muted/60" />
            <div className="h-2.5 w-8 rounded-pill bg-text-muted/60" />
            <div className="h-2.5 w-12 rounded-pill bg-text-muted/60" />
          </div>
        </div>
      </div>
    </article>
  );
}
