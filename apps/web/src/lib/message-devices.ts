/**
 * The one place the legacy device id is written down.
 *
 * It has to be known on both sides — the browser adopts it when it finds a key
 * with no device id, and the server backfilled every pre-0075 row with it — and
 * the architecture rule forbids a client module from importing `@/server/*`.
 * Two copies of a constant that must agree is precisely the drift this
 * codebase's tooling exists to prevent, so it lives here, in a module both may
 * import, and nowhere else.
 */
export const LEGACY_DEVICE_ID = "legacy";
