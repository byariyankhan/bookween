import { Kysely } from "kysely";

// Per-category override for the writer profile's Services-tab label
// (founder's call: the auto mapping in lib/writer-services.ts stays the
// default, and the admin dashboard's Verification Categories screen can
// manually rename it per badge — e.g. journalist -> "Publications").
// Null = use the automatic label.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("verificationCategory").addColumn("servicesLabel", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("verificationCategory").dropColumn("servicesLabel").execute();
}
