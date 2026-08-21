import type { PostPreview } from "@/lib/types";
import { PostCard } from "./post-card";

export function FeedGrid({
  posts,
  showAuthor = true,
}: {
  posts: PostPreview[];
  showAuthor?: boolean;
}) {
  return (
    <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {posts.map((post, index) => (
        <div key={post.id} className="page-enter" style={{ animationDelay: `${50 + index * 50}ms` }}>
          <PostCard post={post} showAuthor={showAuthor} />
        </div>
      ))}
    </div>
  );
}
