// Every primary key in this database is a UUID column. A value that is not
// even uuid-shaped must be refused BEFORE it reaches a query: Postgres
// answers `invalid input syntax for type uuid` with an error, not an empty
// result, and a route that compares a client-supplied string against an id
// column would turn that into a 500.
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuidLike(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}
