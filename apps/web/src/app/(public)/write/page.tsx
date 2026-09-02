import { redirect } from "next/navigation";
import { uuidv7 } from "uuidv7";
import { requireWriterPage } from "@/server/writer-gate";

export const dynamic = "force-dynamic";

// No draft row is created here — /write/[id] renders a blank editor for any
// id that doesn't exist yet, and the first autosave is what actually creates
// the row (see /api/articles/[id]/draft). This route mints a fresh id and
// hands off, so a reload of /write always starts a genuinely new draft.
//
// Server-side writer gate (server/writer-gate.ts): the client-side Write
// buttons already gate on isWriter, but a direct URL must hit the same wall.
export default async function NewArticleRoute() {
  await requireWriterPage();
  redirect(`/write/${uuidv7()}`);
}
