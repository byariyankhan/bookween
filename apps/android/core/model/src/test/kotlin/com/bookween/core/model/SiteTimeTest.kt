package com.bookween.core.model

import java.time.Instant
import java.time.ZoneId
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

/** The site's own wording, not the platform's. */
class SiteTimeTest {

    private val now = Instant.parse("2026-09-09T12:00:00Z")
    private val utc = ZoneId.of("UTC")

    private fun ago(seconds: Long) = SiteTime.relative(now.minusSeconds(seconds), now, utc)

    @Test
    fun `under a minute is Just now`() {
        assertEquals("Just now", ago(0))
        assertEquals("Just now", ago(59))
    }

    @Test
    fun `each threshold is the site's, to the second`() {
        assertEquals("1m ago", ago(60))
        assertEquals("59m ago", ago(59 * 60))
        assertEquals("1h ago", ago(60 * 60))
        assertEquals("23h ago", ago(23 * 3600))
        assertEquals("1d ago", ago(24 * 3600))
        assertEquals("6d ago", ago(6 * 24 * 3600))
        assertEquals("1w ago", ago(7 * 24 * 3600))
        assertEquals("4w ago", ago(4 * 7 * 24 * 3600))
    }

    @Test
    fun `at five weeks it stops counting weeks and prints a date`() {
        // The site's cutoff, and the reason this cannot be a platform helper:
        // Android's would have switched to a date days earlier.
        assertEquals("5 Aug 2026", ago(5 * 7 * 24 * 3600))
    }

    @Test
    fun `a future time is not negative, it is Just now`() {
        assertEquals("Just now", SiteTime.relative(now.plusSeconds(600), now, utc))
    }

    @Test
    fun `the short date is en-GB whatever the phone is set to`() {
        // "Sept", with four letters. Not a typo and not a guess: this is what
        // `toLocaleDateString("en-GB", { month: "short" })` returns on the
        // server's own Node, because current CLDR abbreviates September that
        // way in en-GB and only in en-GB. The spec's example said "Sep"; the
        // running server disagrees with it, and the server is what a reader
        // sees on the site beside the app.
        assertEquals("9 Sept 2026", SiteTime.shortDate(now, utc))
        assertEquals("1 Jan 2026", SiteTime.shortDate(Instant.parse("2026-01-01T00:30:00Z"), utc))
        assertEquals("5 Aug 2026", SiteTime.shortDate(Instant.parse("2026-08-05T00:30:00Z"), utc))
    }

    @Test
    fun `the compact form drops the ago, and nothing else`() {
        fun short(seconds: Long) = SiteTime.shortRelative(now.minusSeconds(seconds), now, utc)
        assertEquals("now", short(0))
        assertEquals("1m", short(60))
        assertEquals("1h", short(3600))
        assertEquals("1d", short(24 * 3600))
        assertEquals("1w", short(7 * 24 * 3600))
        assertEquals("4w", short(4 * 7 * 24 * 3600))
        // Same cutoff as the long form: at five weeks it prints a date.
        assertEquals("5 Aug 2026", short(5 * 7 * 24 * 3600))
        assertEquals("", SiteTime.shortRelative(null, now, utc))
    }

    @Test
    fun `an absent time is an empty string, never the epoch`() {
        assertEquals("", SiteTime.relative(null, now, utc))
        assertEquals("", SiteTime.shortDate(null, utc))
    }

    @Test
    fun `both wire shapes parse, and rubbish does not`() {
        assertEquals(now, SiteTime.parse("2026-09-09T12:00:00Z"))
        assertEquals(now, SiteTime.parse("2026-09-09T12:00:00.000Z"))
        assertEquals(now, SiteTime.parse("2026-09-09T14:00:00+02:00"))
        assertNull(SiteTime.parse(null))
        assertNull(SiteTime.parse(""))
        assertNull(SiteTime.parse("yesterday"))
    }
}
