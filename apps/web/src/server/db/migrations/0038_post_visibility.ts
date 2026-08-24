import type { Kysely } from "kysely";

// Members-only publishing: "public" | "members", plain text enforced in
// application code (schema convention). A members post's content is
// withheld server-side from everyone but the author until a real
// membership-purchase system exists to unlock it. Publishing as "members"
// requires the author's membership to be on (profile.membershipPriceBdt
// set) — enforced in the publish route.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("post")
    .addColumn("visibility", "text", (col) => col.notNull().defaultTo("public"))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").dropColumn("visibility").execute();
}
