package com.bookween.feature.write

import com.bookween.core.model.Uuid7
import com.bookween.core.network.WriterGate
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue

/** Four outcomes, and the two that were bugs first. */
class WriteGateTest {

    private val source = FakeWriteSource()

    @Test
    fun `no session goes to sign-in without asking the server`() = runTest {
        // The bug this branch was written for: a visitor with no account being
        // asked to verify that account. And no request is made at all.
        assertEquals(WriteEntry.SignIn, decideWrite(source, signedIn = false))
        assertEquals(0, source.gateCalls)
    }

    @Test
    fun `a verified writer gets a brand-new draft id`() = runTest {
        source.gate = WriterGate.Allowed("science", "Science")
        val first = decideWrite(source, signedIn = true)
        val second = decideWrite(source, signedIn = true)
        assertTrue(first is WriteEntry.Editor)
        assertTrue(second is WriteEntry.Editor)
        assertTrue(Uuid7.looksLikeUuid(first.draftId))
        // Every press starts a genuinely new draft. Reusing the id would have
        // the second article overwrite the first.
        assertNotEquals(first.draftId, (second as WriteEntry.Editor).draftId)
    }

    @Test
    fun `a pending applicant is not invited to apply again`() = runTest {
        source.gate = WriterGate.Pending("Science", "2026-09-01T10:00:00Z")
        assertEquals(WriteEntry.Pending, decideWrite(source, signedIn = true))
    }

    @Test
    fun `a rejected application falls through to the sheet, on purpose`() = runTest {
        // Reapplying is allowed immediately and the sheet is the way in.
        source.gate = WriterGate.NotAllowed("Not enough published work.")
        assertEquals(WriteEntry.Sheet, decideWrite(source, signedIn = true))
    }

    @Test
    fun `never applied is the sheet too`() = runTest {
        source.gate = WriterGate.NotAllowed(null)
        assertEquals(WriteEntry.Sheet, decideWrite(source, signedIn = true))
    }

    @Test
    fun `every failure lands on the sheet, which is the site's own choice`() = runTest {
        // "Fall through to the gate sheet rather than a dead button." A port
        // that grows an error-and-retry state here is a different product.
        for (failure in listOf(
            WriterGate.NotAuthenticated,
            WriterGate.Offline("no route to host"),
            WriterGate.Failed("HTTP 500"),
            // A 403 from the email gate arrives as this one, and it is why a
            // writer with an unverified email sees the apply sheet.
            WriterGate.Failed("HTTP 403"),
        )) {
            source.gate = failure
            assertEquals(WriteEntry.Sheet, decideWrite(source, signedIn = true), "$failure")
        }
    }

    @Test
    fun `the gate is asked once per press, not per screen`() = runTest {
        source.gateCalls = 0
        decideWrite(source, signedIn = true)
        assertEquals(1, source.gateCalls)
    }
}
