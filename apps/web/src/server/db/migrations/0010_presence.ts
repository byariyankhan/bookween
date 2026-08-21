import type { Kysely } from "kysely";

// Online/offline presence: no WebSocket infrastructure exists yet, so this
// is a simple "last seen" heartbeat — the client pings /api/presence/heartbeat
// periodically while the tab is open and visible (see PresenceHeartbeat),
// and "online" is just derived as "seen within the last couple of minutes"
// (see src/lib/presence.ts) rather than a live push/pull socket state.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("user").addColumn("lastSeenAt", "timestamptz").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("user").dropColumn("lastSeenAt").execute();
}
