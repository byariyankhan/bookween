# One membership, four ways to buy it

The founder's decision, 2026-09-08: memberships are sold on the web through
Paddle, on Android through Google Play Billing, and on iOS through Apple
StoreKit. All three land in one backend entitlement. The writer keeps 80% and
Bookween 20%, with store and payment fees coming out of Bookween's 20%.

This document is the contract all three platforms are built against. It
describes what the repository does **today**, what the decision requires, and
what it costs — measured, not estimated.

Nothing here is implemented yet. Phase 0 changes no production behaviour.

---

## What already exists, and it is more than expected

The schema was written provider-neutral before any of this was decided, and
that turns out to have been the right call:

| Table | Migration | What it already does |
| --- | --- | --- |
| `membership` | 0059 | `readerId`, `writerId`, `priceUsdCents`, `status`, `startedAt`, `currentPeriodEnd`, `canceledAt`. **No Paddle column anywhere.** This IS the entitlement. |
| `membershipPayment` | 0070 | Already carries `provider` and a **unique** `providerTransactionId`. That unique index is the idempotency, and it is already generic. |
| `paymentEvent` | 0068 | Already carries `provider`, the verbatim `payloadJson`, `processedAt` and `error`. Redelivery is already a no-op. |
| `earningsEntry` | 0059 | Append-only signed cents. A refund or chargeback is a compensating row, never an edit. |

`WRITER_REVENUE_SHARE_PERCENT = 80` lives in `apps/web/src/lib/payments.ts` and
is computed from the **full price**, not from the price after fees. So the code
already implements the founder's rule that fees come out of Bookween's share —
it was never written any other way.

Two constraints already in place:

- `membership_one_active_per_pair` — a partial unique index on
  `(readerId, writerId) where status = 'active'`. One active membership per
  reader per writer, whatever sold it. A store purchase that duplicates an
  existing web membership will hit this index, and that is the right place for
  it to be caught.
- `MEMBERSHIP_MIN_USD_CENTS = 100`, `MEMBERSHIP_MAX_USD_CENTS = 100_000` in
  `apps/web/src/lib/currency.ts` — a writer may charge anywhere from **$1.00**
  to $1,000 per month.

## What is missing

1. **`membership` records no source.** Nothing says whether a membership was
   sold by Paddle, Google or Apple, and nothing holds the store's own
   subscription identifier. Without both, a cancellation cannot be routed to the
   rail that owns it and a nightly reconciliation has nothing to reconcile
   against. This is the one schema change the decision actually forces.
2. **No account link at purchase time.** Google and Apple identify a purchase by
   a token the *app* supplies when the purchase begins
   (`obfuscatedAccountId` / `appAccountToken`). If it is not sent, a purchase
   arrives with no way to say whose it is, and the only recovery is asking the
   reader to prove it by hand. It cannot be added retroactively to a purchase
   already made.
3. **No inbound endpoint for either store.** Google sends Real-time Developer
   Notifications through Cloud Pub/Sub; Apple sends App Store Server
   Notifications V2 as signed JWS. Neither resembles Paddle's HMAC-over-raw-body,
   so `verifyPaddleSignature` covers none of it — but `paymentEvent` will hold
   both without a schema change.
4. **Price parity has no answer yet.** See below; it is the hard part.

## The arithmetic, and why it decides the price floor

Let *P* be the monthly price and *f* the store's fee rate. The writer is paid
`0.80 × P` regardless of rail. So:

    Bookween's net  =  0.20 × P  −  (what the rail takes)

**On a store (percentage fee only):**

    Bookween  =  (0.20 − f) × P

This has no break-even price. If *f* exceeds 20%, Bookween loses money on
**every** in-app sale at **every** price — a bigger price is a bigger loss.

| store fee | Bookween keeps | at $5/month |
| --- | --- | --- |
| 15% | 5% of P | $0.25 |
| 20% | nothing | $0.00 |
| 30% | **−10% of P** | **−$0.50** |

Both stores currently offer a reduced rate for small developers and, in Google's
case, for subscriptions generally. Bookween is pre-launch and would qualify.
**Confirm the exact current rate in each developer agreement before shipping —
this table is the shape of the answer, not a quote.** What the shape says is
firm: a 30% rate and an 80% writer share cannot both hold.

**On Paddle (percentage plus a fixed per-transaction fee c):**

    Bookween  =  0.20P − (rP + c)
    break-even at  P = c / (0.20 − r)

With a fixed fee anywhere near half a dollar, the break-even price sits above
$3. **The minimum price the product allows today is $1.00**, and at that price
Bookween pays out more than it collects, every month, per member — on the web,
right now, before any app store is involved. That is not a consequence of this
decision; the decision is what made it worth measuring.

Three ways out, and they are the founder's to choose between:

- **Raise `MEMBERSHIP_MIN_USD_CENTS`** to sit above the break-even price. One
  constant, one file. It changes what existing writers may charge, so it is a
  product decision, not a cleanup.
- **Let the low prices run at a loss** as acquisition cost, knowingly.
- **Take fees off the top instead of out of Bookween's 20%** — i.e. the writer
  gets 80% of what actually arrives. This is the only option that makes the
  arithmetic safe at every price, and it is the one the founder has explicitly
  ruled out. It is listed for completeness, not as a proposal.

## Price parity is the hard problem

Writers set any price from $1.00 to $1,000, in one-cent steps. Neither store
sells at an arbitrary price: both want products registered in advance, from
their own price tiers, in the currencies they support.

There is no clean solution, only trade-offs:

- **A tier ladder.** Register a fixed set of store products ($1, $2, $3, $5,
  $8, …) and round each writer's price to the nearest rung *for store purchases
  only*. The reader pays the rung; the ledger records the rung. Cheap to build,
  and it means the same writer costs a different amount depending on the phone
  in the reader's hand.
- **Register a product per writer.** Exact prices, and an operational cost that
  grows with every writer who joins or changes their price — plus store review
  on each. Realistic at fifty writers, not at five thousand.
- **Sell a Bookween-wide subscription in the apps** rather than per-writer
  memberships, and keep per-writer memberships on the web. A different product,
  and a much larger decision.

The BDT wrinkle sits underneath all of it. `apps/web/src/lib/currency.ts`
records the founder's plan to collect in taka via bKash at a fixed
`BDT_PER_USD = 122` during Bangladesh testing. That is a **fourth** rail, and it
is the one most of the early audience will actually use. The entitlement model
must not be built assuming exactly three.

## The shape of the contract

One entitlement, whoever sold it:

    Membership {
      id, readerId, writerId,
      priceUsdCents,                 // captured at purchase, never re-read from the writer's current price
      status: "active" | "canceled",
      startedAt, currentPeriodEnd, canceledAt,

      source: "paddle" | "google_play" | "app_store" | "bkash",   // NEW
      externalSubscriptionId,                                     // NEW, nullable for rails that have none
    }

Rules every rail must honour, so that "who sold it" never leaks into the rest of
the product:

1. **Access is decided by `status` and `currentPeriodEnd` alone.** No screen and
   no server module may branch on `source`. `source` exists to route a
   cancellation and to reconcile, and for nothing else.
2. **Every rail writes one `membershipPayment` row per transaction**, with its
   own `provider` and `providerTransactionId`. The existing unique index is the
   replay guard, unchanged.
3. **Every inbound notification is stored in `paymentEvent` verbatim before it is
   interpreted**, exactly as Paddle's already is.
4. **Money only ever moves through `earningsEntry`.** A refund or chargeback on
   any rail writes a compensating negative row. There is no update path and
   there must not be one — that is what makes a balance defensible when someone
   disputes it.
5. **The 14-day pending buffer applies to every rail.** A store refund window is
   not shorter than a card chargeback window, and `EARNINGS_PENDING_DAYS` is
   already the one place it is set.
6. **Cancellation is routed, never simulated.** A membership bought on Apple can
   only be cancelled through Apple. The app must send the reader to the right
   place and wait for the notification, rather than writing `canceled` locally
   and hoping the store agrees.
7. **A reader cannot hold two active memberships to one writer.** The partial
   unique index already enforces it; each rail must handle the collision by
   refusing the purchase before it is charged, not after.
