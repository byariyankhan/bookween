import type { PostPreview } from "@/lib/types";
import { PostCard } from "./post-card";

export function FeedGrid({
  posts,
  showAuthor = true,
  maxColumns = 4,
  showManageActions = false,
  onDelete,
  onCoverImageChange,
  onNotInterested,
  fromProfile = false,
}: {
  posts: PostPreview[];
  showAuthor?: boolean;
  // Narrower containers (e.g. the profile page's 1120px column) look
  // cramped at 4-up — capping at 3 gives each card more room.
  maxColumns?: 3 | 4;
  showManageActions?: boolean;
  onDelete?: (postId: string) => void;
  onCoverImageChange?: (postId: string, url: string) => void;
  onNotInterested?: (postId: string) => void;
  // See ArticleCard — profile grids route members-only posts to the
  // designed locked page rather than the feed's read-then-paywall flow.
  fromProfile?: boolean;
}) {
  const gridColsClass =
    maxColumns === 3
      ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
      : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";

  return (
    <div className={`grid w-full gap-5 ${gridColsClass}`}>
      {posts.map((post, index) => (
        <div key={post.id} data-post-id={post.id} className="page-enter" style={{ animationDelay: `${50 + index * 50}ms` }}>
          <PostCard
            post={post}
            showAuthor={showAuthor}
            showManageActions={showManageActions}
            onDelete={onDelete}
            onCoverImageChange={onCoverImageChange}
            onNotInterested={onNotInterested}
            fromProfile={fromProfile}
          />
        </div>
      ))}
    </div>
  );
}
