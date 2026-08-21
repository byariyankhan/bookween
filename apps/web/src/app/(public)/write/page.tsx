"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { uuidv7 } from "uuidv7";

// No draft row is created here — /write/[id] renders a blank editor for any
// id that doesn't exist yet, and the first autosave is what actually creates
// the row (see /api/articles/[id]/draft). This route just mints a fresh id
// and hands off, so a reload of /write always starts a genuinely new draft.
export default function NewArticleRoute() {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/write/${uuidv7()}`);
  }, [router]);

  return <div className="min-h-screen bg-canvas" />;
}
