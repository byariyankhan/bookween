import type { PostPreview } from "@/lib/types";
import { FEED_GRID_COLUMNS } from "@/components/feed/post-card";
import { PostCard } from "./post-card";

export function FeedGrid({
  posts,
  showAuthor = true,
  showManageActions = false,
  onDelete,
  onCoverImageChange,
  onNotInterested,
}: {
  posts: PostPreview[];
  showAuthor?: boolean;
  showManageActions?: boolean;
  onDelete?: (postId: string) => void;
  onCoverImageChange?: (postId: string, url: string) => void;
  onNotInterested?: (postId: string) => void;
  // See ArticleCard — profile grids route members-only posts to the
  // designed locked page rather than the feed's read-then-paywall flow.
}) {
  // No per-caller column count. Every grid on the site breaks at the same
  // widths (FEED_GRID_COLUMNS), so the profile, search and feed grids can
  // no longer disagree about how many cards fit — which is what the old
  // `maxColumns` prop let them do.
  return (
    <div className={`grid w-full gap-5 ${FEED_GRID_COLUMNS}`}>
      {posts.map((post, index) => (
        <div key={post.id} data-post-id={post.id} className="page-enter" style={{ animationDelay: `${50 + index * 50}ms` }}>
          <PostCard
            post={post}
            showAuthor={showAuthor}
            showManageActions={showManageActions}
            onDelete={onDelete}
            onCoverImageChange={onCoverImageChange}
            onNotInterested={onNotInterested}
          />
        </div>
      ))}
    </div>
  );
}
