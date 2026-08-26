import { db } from "@/server/db/client";
import type { WriterServiceItem } from "@/lib/writer-services";

// A writer's service/book/portfolio items in the order they added them —
// this is a curated list (a book series, a portfolio sequence), so the
// writer's own ordering is the display order.
export async function getServicesForUser(userId: string): Promise<WriterServiceItem[]> {
  const rows = await db
    .selectFrom("writerService")
    .select(["id", "title", "url", "coverImageUrl"])
    .where("userId", "=", userId)
    .orderBy("createdAt", "asc")
    .execute();
  return rows;
}
