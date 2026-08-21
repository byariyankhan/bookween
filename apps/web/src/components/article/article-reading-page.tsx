import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookmarkIcon,
  MessageCircleIcon,
  OpenBookIcon,
  ShareIcon,
} from "@/components/ui/icons";
import { CommentSection } from "@/components/comments/comment-section";
import { ArticleCard } from "@/components/feed/post-card";
import { articleReadingData, type ArticleContentBlock } from "@/lib/article-reading-data";
import { feedPosts } from "@/lib/fixtures/home-feed";

const suggestedPosts = feedPosts
  .filter((post) => post.id !== articleReadingData.id)
  .slice(0, 4);

function CategoryTag({ children }: { children: React.ReactNode }) {
  return (
    <p className="inline-flex rounded-full bg-accent/15 px-4 py-1.5 text-[13px] font-medium text-accent">
      {children}
    </p>
  );
}

function AuthorRow() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent/35 text-base font-semibold text-text">
        {articleReadingData.author.initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium text-text">
          {articleReadingData.author.name}
        </p>
        <p className="text-[13px] text-text-muted">
          <time dateTime="2026-08-18">{articleReadingData.publishedAt}</time>
          <span className="px-2">-</span>
          {articleReadingData.readTime}
        </p>
      </div>
      <button
        type="button"
        className="rounded-full border border-accent px-5 py-2 text-sm font-medium text-accent transition-colors hover:bg-accent hover:text-accent-contrast focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        Follow
      </button>
    </div>
  );
}

function HeroPlaceholder() {
  return (
    <figure className="mt-10">
      <div className="flex h-[400px] w-full items-center justify-center rounded-xl bg-surface">
        <OpenBookIcon className="size-16 text-accent/35" aria-hidden="true" />
      </div>
      <figcaption className="mt-3 text-center text-xs text-text-muted">
        {articleReadingData.imageCaption}
      </figcaption>
    </figure>
  );
}

function ArticleBlock({ block }: { block: ArticleContentBlock }) {
  if (block.type === "heading") {
    return (
      <h2 className="mb-5 mt-12 text-[28px] font-bold leading-tight text-text">
        {block.text}
      </h2>
    );
  }

  if (block.type === "quote") {
    return (
      <blockquote className="my-10 border-l-[3px] border-gold py-1 pl-8 text-[24px] font-medium leading-[38px] text-gold">
        &quot;{block.text}&quot;
      </blockquote>
    );
  }

  if (block.type === "list") {
    return (
      <ul className="my-7 space-y-3">
        {block.items.map((item) => (
          <li key={item} className="flex gap-4 text-[17px] leading-[30px] text-body">
            <span className="mt-[13px] size-2 shrink-0 rounded-full bg-accent" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    );
  }

  return <p className="text-[17px] leading-[30px] text-body">{block.text}</p>;
}

function EngagementButton({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="inline-flex h-9 items-center gap-2 rounded-full bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      {children}
    </button>
  );
}

function EngagementBar() {
  return (
    <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-text-muted/15 pt-8">
      <div className="flex flex-wrap items-center gap-3">
        <EngagementButton label="Like article">
          <ArrowUpIcon className="size-4" aria-hidden="true" />
          <span>{articleReadingData.engagement.likes}</span>
        </EngagementButton>
        <EngagementButton label="Dislike article">
          <ArrowDownIcon className="size-4" aria-hidden="true" />
        </EngagementButton>
        <span className="hidden h-6 w-px bg-text-muted/15 sm:block" />
        <EngagementButton label="Comment on article">
          <MessageCircleIcon className="size-4" aria-hidden="true" />
          <span>{articleReadingData.engagement.comments}</span>
          <span>Comment</span>
        </EngagementButton>
        <EngagementButton label="Share article">
          <ShareIcon className="size-4" aria-hidden="true" />
          <span>Share</span>
        </EngagementButton>
      </div>
      <EngagementButton label="Save article">
        <BookmarkIcon className="size-4" aria-hidden="true" />
        <span>Save</span>
      </EngagementButton>
    </div>
  );
}

function RelatedSidebar() {
  return (
    <aside className="no-scrollbar w-full min-[1180px]:sticky min-[1180px]:top-[104px] min-[1180px]:max-h-[calc(100vh-128px)] min-[1180px]:w-[var(--size-related-sidebar)] min-[1180px]:shrink-0 min-[1180px]:overflow-y-auto min-[1180px]:pr-1">
      <h2 className="text-base font-bold text-text">Related Articles</h2>
      <div className="mt-4 space-y-5">
        {suggestedPosts.map((post) => (
          <ArticleCard key={post.id} post={post} />
        ))}
      </div>
    </aside>
  );
}

export function ArticleReadingPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 pb-24 pt-[60px] sm:px-8">
      <div className="grid items-start gap-10 min-[1180px]:grid-cols-[minmax(0,720px)_320px]">
        <div className="min-w-0">
          <article className="mx-auto w-full max-w-[var(--size-article-content)] min-[1180px]:mx-0">
            <header>
              <CategoryTag>{articleReadingData.category}</CategoryTag>
              <h1 className="mt-5 text-[36px] font-bold leading-[1.2] text-text sm:text-[42px]">
                {articleReadingData.title}
              </h1>
              <p className="mt-4 text-xl leading-8 text-text-muted">
                {articleReadingData.subtitle}
              </p>
              <div className="mt-6">
                <AuthorRow />
              </div>
              <div className="mt-3 h-px bg-text-muted/15" />
            </header>

            <HeroPlaceholder />

            <div className="mt-10 space-y-6">
              {articleReadingData.content.map((block, index) => (
                <ArticleBlock key={`${block.type}-${index}`} block={block} />
              ))}
            </div>

            <EngagementBar />
          </article>
          <CommentSection articleId={articleReadingData.id} />
        </div>
        <RelatedSidebar />
      </div>
    </main>
  );
}
