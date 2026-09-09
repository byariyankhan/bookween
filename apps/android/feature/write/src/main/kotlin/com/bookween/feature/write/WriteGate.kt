package com.bookween.feature.write

import com.bookween.core.model.Uuid7
import com.bookween.core.network.WriteSource
import com.bookween.core.network.WriterGate

/**
 * Where a press of Write actually goes.
 *
 * FOUR outcomes, not two, and the order is the site's own. Two of them exist
 * because they were bugs first, and `use-write-gate.ts` says so in comments
 * that read like scars: a visitor with no account was being asked to verify
 * that account, and a person who had already applied was being invited to
 * apply again. Shipping "verified or not" reproduces both.
 */
sealed interface WriteEntry {
    /** No session. Straight to sign-in, with no request made. */
    data object SignIn : WriteEntry

    /** A verified writer, and a brand-new draft id nobody has seen. */
    data class Editor(val draftId: String) : WriteEntry

    /** Applied, still waiting. */
    data object Pending : WriteEntry

    /** Everything else — including every failure. See [decide]. */
    data object Sheet : WriteEntry
}

/**
 * The gate, asked at the moment of the tap.
 *
 * On the site this is checked on tap and NOT on mount, and the comment says
 * why: these controls render on every page, so a check on mount would multiply
 * the request count by every navigation. The bottom bar is on every screen
 * here too, and the route is not rate limited, so the same rule holds.
 *
 * Every failure lands on the sheet, deliberately. A 401, a 403, a 500, a
 * malformed body and being on a train all produce "Publishing on Bookween is
 * earned." That is not an oversight to improve on: the site's comment is
 * "fall through to the gate sheet rather than a dead button", and a port that
 * grows an error-and-retry state here is a different product. The ONE thing
 * this does differently is the signed-out branch — the web checks a hydration
 * flag that makes a signed-out visitor land on the sheet if they are fast
 * enough, and an app has no hydration, so no session means sign-in, always.
 */
suspend fun decideWrite(source: WriteSource, signedIn: Boolean): WriteEntry {
    if (!signedIn) return WriteEntry.SignIn
    return when (val gate = source.gate()) {
        // `verifiedCategory` and nothing else opens the editor. An APPROVED
        // application whose profile column is unset does NOT — the hook reads
        // the column first and only handles "pending" after it, so an approval
        // that never wrote the column falls here with the rejections. Not a
        // status enum; a single truthy field.
        is WriterGate.Allowed -> WriteEntry.Editor(Uuid7.mint())
        is WriterGate.Pending -> WriteEntry.Pending
        // A rejected application falls through on purpose — reapplying is
        // allowed immediately and the sheet is the way in.
        is WriterGate.NotAllowed -> WriteEntry.Sheet
        WriterGate.NotAuthenticated -> WriteEntry.Sheet
        is WriterGate.Offline -> WriteEntry.Sheet
        is WriterGate.Failed -> WriteEntry.Sheet
    }
}
