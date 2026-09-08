# contract/

What the web, Android and iOS are all built against. Written by people; held to
the code by `bin/inventory.mjs --check` wherever a machine can check it.

| File | What it settles | Checked in CI |
| --- | --- | --- |
| `operations.json` | All 113 HTTP operations: query, body, response shape, status codes, and whether a native client can use each one as it stands. | Yes — an operation that appears or disappears fails the build. |
| `realtime.json` | The five frames the message stream can send, and the transport rules around them. | Yes — in both directions. |
| `authentication.md` | How a native app signs in: bearer over the existing session row, and the two Better-Auth endpoints that look right and are not. | No |
| `versioning.md` | `/api/v1` as an alias, additive-only, and the update floor that has to ship unused in v1.0.0. | No |
| `membership-entitlement.md` | One entitlement, four rails, and the arithmetic that decides whether each rail can pay for itself. | No |
| `multi-device-encryption.md` | Why a reader with a phone and a laptop cannot read messages on both, and the three ways out. | No |
| `push-notifications.md` | What a push may say, and why it can only ever say so little. | No |
| `typography-and-fonts.md` | The four faces, and what will not match on a phone however carefully it is built. | No |

## The three questions these answer

**Can a phone render this screen?** `generated/screens.json` counts it: 48 of 70
site pages read the database directly through a server component, so they emit
HTML and nothing a native client can parse. `operations.json` says which of the
113 operations close that gap — 66 as they stand, 18 with a named change, 29
never (they belong to the dashboard or to Paddle).

**What breaks a shipped app?** `versioning.md`. An APK calls what it was built
against until its owner updates, and some never will.

**What can the server actually promise?** The parts that say *no*. A push cannot
carry a message body, because the server has no key. A reader cannot read their
messages on two devices, because `userMessageKey` is keyed by user with no
device dimension. Bengali text will not match the web pixel for pixel, because
Chrome, Android and iOS use three different shapers. `bearer()` cannot be added
in Phase 0, because it changes a header on the web's own responses.

Those refusals are the most useful thing in this folder. A contract that only
lists what is possible gets read once; one that says what is impossible gets
consulted every time somebody asks for it again.
