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
     * `formatShortRelativeTime` — the same thresholds with no "ago": the
     * compact form the conversation list and the notification rows use.
     */
    fun shortRelative(instant: Instant?, now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): String {
        if (instant == null) return ""
        val seconds = maxOf(0L, ChronoUnit.SECONDS.between(instant, now))
        if (seconds < 60) return "now"
        val minutes = seconds / 60
        if (minutes < 60) return "${minutes}m"
        val hours = minutes / 60
        if (hours < 24) return "${hours}h"
        val days = hours / 24
        if (days < 7) return "${days}d"
        val weeks = days / 7
        if (weeks < 5) return "${weeks}w"
        return shortDate(instant, zone)
    }

    /**
     * `formatShortDate` — `toLocaleDateString("en-GB", …)`, e.g. "9 Sept 2026".
     *
     * en-GB is hard-coded on the site and hard-coded here. A device locale
     * would give "Sep 9, 2026" on a US phone, which is a different string in
     * a place the site has only one.
     */
    fun shortDate(instant: Instant?, zone: ZoneId = ZoneId.systemDefault()): String {
        if (instant == null) return ""
        return SHORT_DATE.withZone(zone).format(instant)
    }

    /**
     * `formatMembershipDay` — "4 Oct", the day a membership renews.
     *
     * The membership screens' own format and not `shortDate`'s: en-GB with a
     * day and a month and no year, because a renewal is always within twelve
     * months and the year would be the longest part of the shortest column
     * on that screen.
     */
    fun dayMonth(instant: Instant?, zone: ZoneId = ZoneId.systemDefault()): String {
        if (instant == null) return ""
        return DAY_MONTH.withZone(zone).format(instant)
    }

    /**
     * The divider above the first message of a day.
     *
     * "Today" and "Yesterday" are the site's own words; anything older is the
     * short date. The comparison is on the CALENDAR day in the reader's zone,
     * not on elapsed hours — a message at 23:50 and one at 00:10 are two days
     * apart to a person and twenty minutes apart to a clock.
     */
    fun dayLabel(instant: Instant?, now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): String {
        if (instant == null) return ""
        val day = instant.atZone(zone).toLocalDate()
        val today = now.atZone(zone).toLocalDate()
        return when (day) {
            today -> "Today"
            today.minusDays(1) -> "Yesterday"
            else -> shortDate(instant, zone)
        }
    }

    /** The clock time on a bubble, in the reader's own zone. */
    fun clock(instant: Instant?, zone: ZoneId = ZoneId.systemDefault()): String {
        if (instant == null) return ""
        return CLOCK.withZone(zone).format(instant)
    }

    /** Whether two messages belong under the same day divider. */
    fun sameDay(a: Instant?, b: Instant?, zone: ZoneId = ZoneId.systemDefault()): Boolean {
        if (a == null || b == null) return false
        return a.atZone(zone).toLocalDate() == b.atZone(zone).toLocalDate()
    }

    /**
     * A profile's presence line, in the profile page's own words.
     *
     * `/id/[code]`'s own `getProfileActivityStatus`, and NOT
     * `lib/presence.ts`'s `formatLastSeen` — the two differ deliberately and
     * a phone must copy the one the profile uses: "Active now" over "Online",
     * "Last seen 3h ago" where the other says "Active 3h ago", and a short
     * US date once a day has passed. Online is under two minutes, the same
     * threshold `isOnline` applies everywhere else.
     *
     * The wording is never localised, exactly as the site never localises it.
     */
    fun profileActivity(
        lastSeenAt: Instant?,
        now: Instant = Instant.now(),
        zone: ZoneId = ZoneId.systemDefault(),
    ): Presence {
        if (lastSeenAt != null && ChronoUnit.MILLIS.between(lastSeenAt, now) < ONLINE_WITHIN_MILLIS) {
            return Presence("Active now", online = true)
        }
        // No timestamp at all is an account that has not been seen since the
        // column existed. The site says so vaguely rather than inventing one.
        if (lastSeenAt == null) return Presence("Last seen a while ago", online = false)
        val minutes = ChronoUnit.MINUTES.between(lastSeenAt, now).coerceAtLeast(0)
        if (minutes < 60) return Presence("Active ${minutes}m ago", online = false)
        val hours = minutes / 60
        if (hours < 24) return Presence("Last seen ${hours}h ago", online = false)
        return Presence("Last seen " + US_DAY.withZone(zone).format(lastSeenAt), online = false)
    }

    /** What the profile says about someone, and whether the dot is lit. */
    data class Presence(val text: String, val online: Boolean)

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

    private val CLOCK: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm", Locale.UK)

    private val DAY_MONTH: DateTimeFormatter =
        DateTimeFormatter.ofPattern("d MMM", Locale.UK)

    /** `toLocaleDateString("en-US", { month: "short", day: "numeric" })`. */
    private val US_DAY: DateTimeFormatter = DateTimeFormatter.ofPattern("MMM d", Locale.US)

    /** `lib/presence.ts`'s own two minutes. */
    private const val ONLINE_WITHIN_MILLIS = 2 * 60 * 1000L
}
