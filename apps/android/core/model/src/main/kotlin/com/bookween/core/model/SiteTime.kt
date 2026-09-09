package com.bookween.core.model

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

/**
 * Times, worded the way the site words them.
 *
 * `DateUtils.getRelativeTimeSpanString` is the obvious Android answer and the
 * wrong one twice over: its thresholds differ (it says "yesterday" where the
 * site says "1d ago", and switches to a date after a week where the site keeps
 * counting weeks to five), and it LOCALISES, so a Bengali phone would read
 * "৩ দিন আগে" beside an English "Draft". The site's own function
 * (`lib/feed-format.ts`) never localises, so neither does this.
 *
 * The clock is a parameter so a test can pin it; nothing here reads the wall
 * clock on its own.
 */
object SiteTime {

    /** `formatRelativeTime` — "Just now", "5m ago", … then a short date. */
    fun relative(instant: Instant?, now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): String {
        if (instant == null) return ""
        val seconds = maxOf(0L, ChronoUnit.SECONDS.between(instant, now))
        if (seconds < 60) return "Just now"
        val minutes = seconds / 60
        if (minutes < 60) return "${minutes}m ago"
        val hours = minutes / 60
        if (hours < 24) return "${hours}h ago"
        val days = hours / 24
        if (days < 7) return "${days}d ago"
        val weeks = days / 7
        // Weeks only while under five — then the site gives up and prints a
        // date, which is a different sentence, not a longer one.
        if (weeks < 5) return "${weeks}w ago"
        return shortDate(instant, zone)
    }

    /**
     * `formatShortDate` — `toLocaleDateString("en-GB", …)`, e.g. "9 Sep 2026".
     *
     * en-GB is hard-coded on the site and hard-coded here. A device locale
     * would give "Sep 9, 2026" on a US phone, which is a different string in
     * a place the site has only one.
     */
    fun shortDate(instant: Instant?, zone: ZoneId = ZoneId.systemDefault()): String {
        if (instant == null) return ""
        return SHORT_DATE.withZone(zone).format(instant)
    }

    /** An ISO instant off the wire, or null when the field was blank or odd. */
    fun parse(iso: String?): Instant? {
        if (iso.isNullOrBlank()) return null
        return runCatching { Instant.parse(iso) }.getOrNull()
            ?: runCatching {
                java.time.OffsetDateTime.parse(iso).toInstant()
            }.getOrNull()
    }

    private val SHORT_DATE: DateTimeFormatter =
        DateTimeFormatter.ofPattern("d MMM uuuu", Locale.UK)
}
