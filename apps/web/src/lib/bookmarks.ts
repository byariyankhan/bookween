// Client-safe types only. This used to be lib/fixtures/bookmarks.ts and also
// carried a hand-written sample dataset; the real screens have rendered
// real rows for weeks, so the sample is gone and only the shape remains.

import type { PostPreview } from "@/lib/types";

export type BookmarkFolder = {
  id: string;
  name: string;
  isSystem: boolean;
};

export type BookmarkedPost = PostPreview & {
  folderIds: string[];
  bookmarkedAt: string;
};
