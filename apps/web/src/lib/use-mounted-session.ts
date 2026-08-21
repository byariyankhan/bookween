"use client";

import { useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth-client";

// Whether hydration has finished — `false` on the server and during the
// client's own first render (before it's had a chance to attach to the
// already-rendered DOM), `true` on every render after. `useSyncExternalStore`
// is the React-recommended way to get exactly this "differs between server
// and client's first paint" value without it itself causing a mismatch —
// unlike a `useState` + `useEffect(() => setMounted(true))` version, there's
// no effect setting state after the fact, just a store snapshot that's
// allowed to answer differently for the initial server/client render.
function subscribe() {
  return () => {};
}

function getClientSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}

function useHydrated() {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}

// `authClient.useSession()`'s `isPending` isn't hydration-safe on its own.
// During SSR it always starts `true` (the server has no way to check a
// session synchronously), but the client can resolve "no session" (or,
// for a signed-in visitor, "has a session") from the cookie before React's
// very first paint — so a component that branches its rendered markup on
// `isPending`/`session` right away can render a real hydration mismatch:
// the server's HTML (still "pending") won't match the client's actual
// first render (already resolved). Confirmed via the full non-minified
// dev error, which pointed at exactly this in `ProfileMenu`.
//
// Gating on `useHydrated()` forces the client's first render to match the
// server's — both see `isPending: true` — and the real session-dependent
// render happens on the very next (still pre-paint) render pass instead.
export function useMountedSession() {
  const session = authClient.useSession();
  const hydrated = useHydrated();

  return { ...session, isPending: !hydrated || session.isPending };
}
