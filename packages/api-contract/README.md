# @bookween/api-contract

The one description of Bookween's HTTP API that the web, Android and iOS are
all built against.

Two halves, and the split is deliberate:

| | What it holds | Who writes it |
| --- | --- | --- |
| `generated/routes.json` | Facts a script can prove: served path, exported methods, which gate authenticates it, whether it is rate limited, which status codes appear in the handler. | The extractor, on every run. |
| `contract/operations.json` | What a caller needs and gets: query parameters, request body, response shape, and whether a native client can use it as it stands. | A person, after reading the handler. |

The second half cannot be generated. These routes hand-roll their validation —
there is no zod and no schema object to read — so the shape lives in the
destructuring, the checks and the SQL. A text scraper guessing at that would
produce a contract that is confidently wrong, which is worse than no contract:
two apps would be built against it before anyone found out.

So the extractor's job is not to invent the shapes. It is to make sure the
written ones can never quietly fall out of step with the routes they describe.

## Usage

```
node packages/api-contract/bin/inventory.mjs          # refresh generated/routes.json
node packages/api-contract/bin/inventory.mjs --check  # exit 1 if it drifted
```

`--check` fails when a served operation has no contract entry, or an entry
describes an operation that no longer exists.

That costs something: adding an endpoint now means writing down what it returns,
in the same commit. It is the same bargain `PUBLIC_API_ROUTES` already strikes
in `apps/web/scripts/check-architecture.mjs` — there, exposing a route without a
session becomes a visible decision rather than an omission. Here, an endpoint
that two shipped apps will be built against becomes a written contract rather
than something a developer reconstructs from a handler months later, on the
other side of a release the users cannot be asked to undo.

## What the extraction found

Measured, not estimated — run the command above to reproduce every number.

- **95 route files, 113 operations**: 59 POST, 28 GET, 14 DELETE, 7 PATCH,
  5 PUT.
- **Authentication**: 59 by Better-Auth session, 22 by the separate dashboard
  session, 4 by the verified-writer gate, 1 by Paddle's HMAC, 9 deliberately
  public. Nothing is unaccounted for.
- **Errors are already uniform in shape**: every failure in the app returns
  `{ error: string }`, 344 of them, one key name throughout. That consistency is
  worth keeping.
- **But the error string is an English sentence, not a code.** `"Not
  authenticated"`, `"Article not found"`, `"User not found."` and `"User not
  found"` — the last two differ only by a full stop. A Bengali-first app cannot
  translate those, and cannot branch on them safely. An additive `code` field
  alongside the existing `error` string would fix both without changing a single
  byte the web reads.
- **Pagination is three conventions**: `limit` appears 163 times, `page` 36,
  `offset` 11. There is no cursor anywhere.
- **The home feed pages by exclusion, over POST.** `POST /api/feed/page` carries
  the ids the reader has already seen — up to `HOME_FEED_MAX_EXCLUDE`, 480 of
  them. At the deepest page that is roughly 18 KB of UUIDs uploaded to fetch 24
  articles, on every scroll, and it cannot be cached because it is a POST. On
  the desktop web that is invisible. On a phone on a Bangladeshi mobile network
  it is the single most expensive request in the product.

None of these are changed by this package. Phase 0 records what is true; a
change to any of them is a change to production behaviour and belongs to a later
phase, with the founder's word before it happens.

## Conventions this contract fixes for all three platforms

- **One error envelope**: `{ error: string }` today. Any addition is additive —
  a new key, never a changed or removed one, because a shipped app parses the
  old shape forever.
- **Path parameters keep Next's spelling** (`/api/articles/[id]/comments`) so an
  entry can be matched back to the file that serves it without a translation
  table.
- **An operation is keyed `METHOD /path`.** That is the identity used by the
  drift check, and the identity the native clients generate their call sites
  from.
