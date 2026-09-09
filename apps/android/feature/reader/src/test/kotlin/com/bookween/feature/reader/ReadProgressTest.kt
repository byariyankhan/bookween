package com.bookween.feature.reader

import com.bookween.core.network.ReadStage
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * What counts as a read.
 *
 * These weights decide what everyone's feed looks like — a meaningful read is
 * 3 in `feed-ranking.ts` and a completed one is 5 — so the thresholds are the
 * web's own to the millisecond. A stricter or looser rule here would rank the
 * same article differently depending on what someone read it on.
 *
 * Until this existed the app reported nothing at all: `reportReadProgress` had
 * no caller and sent a body the route answered 400 to.
 */
class ReadProgressTest {

    private val full = 1f

    @Test
    fun `the thresholds are the site's own`() {
        assertEquals(30_000L, DWELL_MILLIS)
        assertEquals(0.4f, SCROLL_FRACTION)
    }

    @Test
    fun `under thirty seconds nothing counts, however far it was scrolled`() {
        assertEquals(
            emptySet(),
            stagesReached(dwellMillis = 29_999, maxScrollFraction = full, bottomSeen = true),
        )
    }

    @Test
    fun `thirty seconds and forty percent is a meaningful read`() {
        assertEquals(
            setOf(ReadStage.MEANINGFUL),
            stagesReached(dwellMillis = 30_000, maxScrollFraction = 0.4f, bottomSeen = false),
        )
    }

    @Test
    fun `just under forty percent is not`() {
        assertEquals(
            emptySet(),
            stagesReached(dwellMillis = 60_000, maxScrollFraction = 0.39f, bottomSeen = false),
        )
    }

    /**
     * Reaching the end sends BOTH, and that is right: the server records each
     * stage once and a completed read is a meaningful one too. Sending only
     * "completed" would leave `meaningfulAt` null on an article somebody
     * finished.
     */
    @Test
    fun `reaching the end is both a meaningful read and a completed one`() {
        assertEquals(
            setOf(ReadStage.MEANINGFUL, ReadStage.COMPLETED),
            stagesReached(dwellMillis = 30_000, maxScrollFraction = full, bottomSeen = true),
        )
    }

    /**
     * Flicking to the bottom in two seconds is not finishing an article, and
     * the web's rule says so by requiring the dwell for "completed" as well.
     */
    @Test
    fun `flicking to the bottom in a second finishes nothing`() {
        assertEquals(
            emptySet(),
            stagesReached(dwellMillis = 1_000, maxScrollFraction = full, bottomSeen = true),
        )
    }

    /** The wire spelling the route accepts, and the only one it accepts. */
    @Test
    fun `the stages are spelled the way the endpoint reads them`() {
        assertEquals("meaningful", ReadStage.MEANINGFUL.wire)
        assertEquals("completed", ReadStage.COMPLETED.wire)
    }
}
