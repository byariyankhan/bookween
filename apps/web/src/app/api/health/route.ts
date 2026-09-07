import { NextResponse } from "next/server";
import { sql } from "kysely";
import { db } from "@/server/db/client";
import { redisReachable } from "@/server/rate-limit";

// Whether this container can actually serve, for something outside the VPS
// to ask on a schedule. A machine cannot report that it stopped answering,
// so the value of this endpoint is entirely in being polled from elsewhere
// (.github/workflows/uptime-watch.yml, and any uptime service pointed at
// it) — nothing here alerts on its own.
//
// "Up" means more than the process being alive: a web container whose
// database is unreachable answers every page with an error while a plain
// TCP check calls it healthy. So it touches both dependencies, and both
// with the cheapest question that proves a round trip really happened.
//
// Deliberately public and deliberately thin: no version, no hostname, no
// error text, no counts. Which subsystem is down is what makes the answer
// useful and is not a secret; anything more would be telling a stranger
// about the inside of the machine.
export const dynamic = "force-dynamic";

export async function GET() {
  const [database, redis] = await Promise.all([
    db
      .executeQuery(sql`select 1`.compile(db))
      .then(() => true)
      .catch(() => false),
    redisReachable(),
  ]);

  // Redis down is degraded, not down: the rate limiter falls back to
  // in-process counting and every page still renders. The database being
  // unreachable is the real outage — say so with a 503 so a monitor that
  // only reads status codes still gets it right.
  const ok = database && redis;
  return NextResponse.json(
    { status: database ? (ok ? "ok" : "degraded") : "down", database, redis },
    {
      status: database ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
