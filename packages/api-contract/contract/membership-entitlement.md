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

## What already exists on the code side, too

`apps/web/src/server/payments/provider.ts` defines a `PaymentProvider`
interface that was written for exactly this: "the day a Bangladeshi rail joins
Paddle, it implements this and a router picks per reader; nothing above this
file changes." `createPaymentMethodUpdate` is already optional, for a rail with
no such concept. Three rails do not need a new abstraction — they need the
existing one instantiated more than once, behind a registry keyed by the
membership's source rather than a single cached provider.

Access is decided in one place, `apps/web/src/server/membership-access.ts`:

    "membership"."status" = 'active'
    or ("membership"."status" = 'canceled' and "membership"."currentPeriodEnd" > now())

Note what that says: an **active** row grants access with **no date check at
all**. On Paddle that is safe, because a lapse arrives as a webhook that moves
the status. On a store rail it is not: if a notification is missed, an `active`
row whose period ended months ago keeps granting access indefinitely. Adding a
date check to the active branch would change behaviour for every existing
member, so it is Phase 1 with the founder's word — but it is the first thing a
store rail makes unsafe.

## What is missing

1. **`membership` records no source.** Nothing says whether a membership was
   sold by Paddle, Google or Apple, and nothing holds the store's own
   subscription identifier. Without both, a cancellation cannot be routed to the
   rail that owns it and a nightly reconciliation has nothing to reconcile
   against. This is the one schema change the decision actually forces.
2. **No account link at purchase time, and the slot is smaller than the data.**
   Paddle carries `{readerId, writerId, priceUsdCents}` in `custom_data` — a
   whole object. Google offers two opaque strings of at most 64 characters;
   **Apple offers exactly one UUID** (`appAccountToken`). A membership is
   identified by a *pair* — which reader, which writer — and a pair does not fit
   in a UUID.

   So the tuple cannot travel with the purchase. It has to live here, and the
   token has to be a key to it: our server writes a **purchase-intent row**
   before the store checkout opens, and that row's id *is* the UUID handed to
   the store. Apple's single slot is the binding constraint on the whole
   design — whatever is built must work with one UUID and nothing else.

   If the token is not sent, a purchase arrives with no way to say whose it is,
   and the only recovery is asking the reader to prove it by hand. It cannot be
   added to a purchase already made.

3. **`status` has two values and the stores have five.** A store subscription
   can be in **grace** (payment failed, the store is still retrying, access
   should continue) or **on hold / paused** (access suspended, but the
   subscription is not dead). Neither fits the existing union:

   - Calling grace `active` gives away free reading for the length of the
     retry window.
   - Calling grace `canceled` tells the reader they cancelled, which they did
     not, and shows them the wrong screen.

   This is the one place the entitlement record genuinely has to grow.

4. **The store's own identifier is not equally stable across rails.** Apple's
   `originalTransactionId` is stable for the life of a subscription. Paddle's
   subscription id is stable. **Google's `purchaseToken` is not** — it changes on
   upgrade, downgrade and resubscribe, and the old token is reported in
   `linkedPurchaseToken`. A design that treats the stored reference as immutable
   works on two rails and silently forks memberships on the third.
5. **No inbound endpoint for either store.** Google sends Real-time Developer
   Notifications through Cloud Pub/Sub; Apple sends App Store Server
   Notifications V2 as signed JWS. Neither resembles Paddle's HMAC-over-raw-body,
   so `verifyPaddleSignature` covers none of it — but `paymentEvent` will hold
   both without a schema change.
6. **Price parity has no answer yet.** See below; it is the hard part.

7. **The ledger's replay guard is a `LIKE` over free text.**
   `apps/web/src/server/payments/membership-webhook.ts` checks for a duplicate
   with `.where("description", "like", "%[" + transactionId + "]%")`, in five
   places. Two problems, in order of how much they matter:

   - It cannot use an index. Every webhook scans the ledger's text column, and
     three rails make that three times as often.
   - `_` is a single-character wildcard in SQL `LIKE`, and Paddle's own ids are
     shaped `txn_...`. A collision needs two ids differing only where the
     underscores sit, which is vanishingly unlikely — but a uniqueness guarantee
     that rests on "unlikely" is not one.

   `membershipPayment` already shows the right shape: a real column with a
   unique index. `earningsEntry` should get the same. Phase 1 — it is a
   migration and a change to live webhook code.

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

- **A fixed price ladder, used everywhere — the recommendation.** Bookween
  defines a set of tiers ($1, $2, $3, $5, $8, …), registers them once as
  products in both stores, and uses the same rungs on the web. Writers choose a
  rung rather than a number.

  Rounding *only for store purchases* is the tempting half-measure and it is
  worse: the same writer then costs a different amount depending on the phone in
  the reader's hand, and the ledger has to record which. Arbitrary prices and
  store-registered products are mutually exclusive, and no amount of engineering
  reconciles them — so the choice is which side gives way, once, for everyone.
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
      priceUsdCents,          // captured at purchase, never re-read from the writer's current price
      startedAt, currentPeriodEnd, canceledAt,

      status: "active"        // paid and running
            | "grace"         // NEW — payment failed, the store is retrying, access CONTINUES
            | "on_hold"       // NEW — access SUSPENDED, the subscription is not dead
            | "paused"        // NEW — the reader paused it (Google only), access suspended
            | "canceled",     // will not renew; access runs to currentPeriodEnd

      source: "paddle" | "google_play" | "app_store" | "bkash",   // NEW
      externalRef,            // NEW — Paddle subscription id / Apple originalTransactionId /
                              //       Google purchaseToken (NOT stable — see linkedPurchaseToken)
    }

    PurchaseIntent {           // NEW — written before a store checkout opens
      id,                      // a UUID. THIS is what goes in Apple's appAccountToken
                               // and Google's obfuscatedAccountId
      readerId, writerId, priceUsdCents, source,
      createdAt, consumedAt,
    }

The access predicate then reads: `status in ('active','grace')`, or
`status in ('canceled','on_hold','paused') and currentPeriodEnd > now()` — and
the `active` branch gains the date check it does not have today, which is the
change that makes a missed store notification stop granting free access forever.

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
