package com.bookween.core.model

import java.time.LocalDate
import java.time.format.DateTimeFormatter

/**
 * The sign-up and sign-in rules, ported from `components/auth/auth-form.tsx`.
 *
 * Ported rather than reinvented, and checked against that file line by line:
 * a phone that accepts a name the web rejects sends a request that fails for
 * a reason the reader was never told, and one that rejects a name the web
 * accepts locks out an account that already exists.
 *
 * Plain JVM and no Android import, so the whole rule set is testable in
 * milliseconds — which is what makes a table of Bengali, English and hostile
 * inputs cheap enough to be worth writing.
 */
object AuthValidation {

    /** `^[^\s@]+@[^\s@]+\.[^\s@]+$` on the web. Not RFC 5322 — deliberately the same shape. */
    private val EMAIL = Regex("""^[^\s@]+@[^\s@]+\.[^\s@]+$""")

    /**
     * Letters AND combining marks, joined by a space, apostrophe or hyphen.
     *
     * `\p{M}` is the whole point, and it is here because the web's version of
     * this rule did not have it: খান is খ + া + ন, the vowel sign is a mark,
     * and `\p{L}` alone matches NO Bengali name at all. Porting the rule is
     * what found it — see `apps/web/src/lib/person-name.ts`, where the fixed
     * rule now lives on that side.
     *
     * ZWNJ and ZWJ are admitted for the reason `seo.ts` admits them: inside a
     * conjunct they are part of the word. They cannot be a name on their own,
     * because the two-letter minimum below counts letters only.
     */
    private val NAME = Regex("""^[\p{L}\p{M}‌‍]+(?:[ '\-][\p{L}\p{M}‌‍]+)*$""")

    private val LETTER = Regex("""\p{L}""")

    /** `DD / MM / YYYY`, with the spaces the web's own pattern tolerates. */
    private val DATE = Regex("""^(\d{1,2})\s*/\s*(\d{1,2})\s*/\s*(\d{4})$""")

    /** The minimum age the web enforces before it will call sign-up. */
    const val MINIMUM_AGE = 13

    /** The minimum the server's own password rule accepts. */
    const val MINIMUM_PASSWORD_LENGTH = 8

    val GENDERS: List<Pair<String, String>> = listOf(
        "male" to "Male",
        "female" to "Female",
        "other" to "Other",
        "prefer-not-to-say" to "Prefer not to say",
    )

    fun name(value: String, label: String): String? {
        val trimmed = value.trim()
        if (trimmed.isEmpty()) return "Enter your ${label.lowercase()}."
        if (LETTER.findAll(trimmed).count() < 2) return "$label must be at least 2 letters."
        if (!NAME.matches(trimmed)) return "$label can only contain letters."
        return null
    }

    fun email(value: String): String? =
        if (EMAIL.matches(value.trim())) null else "Enter a valid email address."

    fun signUpPassword(value: String): String? =
        if (value.length >= MINIMUM_PASSWORD_LENGTH) null
        else "Password must be at least $MINIMUM_PASSWORD_LENGTH characters."

    fun signInPassword(value: String): String? =
        if (value.isNotEmpty()) null else "Enter your password."

    /**
     * `DD/MM/YYYY` → a date, or null.
     *
     * Rejects 31/02/2000 rather than rolling it into March: [LocalDate.of]
     * throws on an impossible day, which is the behaviour the web gets by
     * building the date and checking the parts came back unchanged.
     */
    fun parseDateOfBirth(value: String): LocalDate? {
        val match = DATE.matchEntire(value.trim()) ?: return null
        val (day, month, year) = match.destructured
        return runCatching { LocalDate.of(year.toInt(), month.toInt(), day.toInt()) }.getOrNull()
    }

    fun dateOfBirth(value: String, today: LocalDate): String? {
        if (value.isBlank()) return "Enter your date of birth."
        val date = parseDateOfBirth(value) ?: return "Use DD / MM / YYYY."
        // `today` is a parameter rather than LocalDate.now() so a birthday
        // exactly on the boundary can be tested at all. It is also the only
        // way to test it the same way twice.
        if (date > today.minusYears(MINIMUM_AGE.toLong())) return "You must be at least $MINIMUM_AGE years old."
        return null
    }

    /**
     * What goes in the request body.
     *
     * UTC midnight, because a birth date has no time of day and anything else
     * shifts the calendar date by the device's offset — a reader in Dhaka
     * (UTC+6) registering 20/05/1990 would be stored as the 19th. The web
     * carries the same fix and a migration named after the bug.
     */
    fun dateOfBirthForRequest(date: LocalDate): String =
        date.format(DateTimeFormatter.ISO_LOCAL_DATE) + "T00:00:00.000Z"
}
