package com.bookween.core.model

/**
 * How long a code is, how long you wait to resend it, and how many tries it
 * survives.
 *
 * Ported from `apps/web/src/lib/auth-otp.ts`, and the values are the server's
 * rather than this file's: `emailOTP({ otpLength: 7, expiresIn: 300,
 * allowedAttempts: 3 })` in `apps/web/src/server/auth.ts`. Wrong here means a
 * screen that cannot succeed — a six-box entry can never send a code the
 * server will accept.
 */
object Otp {
    /** Seven digits, not the plugin's default six (founder, 2026-08-27). */
    const val LENGTH = 7

    /**
     * A minute before the resend button unlocks.
     *
     * A courtesy, not a control — the server's own rate limiting is what
     * protects the endpoint, and a countdown a reader could skip by killing
     * the app was never the thing stopping them.
     */
    const val RESEND_SECONDS = 60

    /**
     * After this many wrong tries the server discards the stored code. The
     * screen says so before it happens rather than after the code is already
     * gone.
     */
    const val MAX_ATTEMPTS = 3

    /** How long a code lives. `expiresIn: 60 * 5`. */
    const val LIFETIME_SECONDS = 300

    /**
     * Digits only, never longer than a code — and Bengali numerals count.
     *
     * Used by every path that can produce input — typing, pasting, an autofill
     * — so they cannot disagree about what counts. The realistic paste is a
     * whole sentence with the code inside it.
     *
     * This does one thing the web's version does not, and it is not a
     * divergence for its own sake. JavaScript's `\d` is ASCII-only, so the
     * web simply drops ৫; Kotlin's `Char.isDigit` is Unicode-aware, so a naive
     * port ACCEPTS ৫ and then sends it to a server that reads ASCII — a code
     * that looks right, entered correctly, refused. A Bengali keyboard's
     * number row produces exactly those characters, and this is a Bengali
     * platform.
     *
     * So every Unicode decimal digit is mapped to its ASCII value:
     * ৫৮০৩১২৪ is the code 5803124, because that is what the reader meant.
     */
    fun normalize(value: String): String = buildString {
        for (character in value) {
            // Character.digit answers for any Unicode decimal digit, and -1
            // for everything else — which is the filter and the mapping in
            // one call.
            val digit = Character.digit(character, 10)
            if (digit >= 0) {
                append('0' + digit)
                if (length == LENGTH) return@buildString
            }
        }
    }

    /** "00:59" — a countdown reads wrong without the leading zeros. */
    fun countdown(totalSeconds: Int): String {
        val safe = maxOf(0, totalSeconds)
        return "%02d:%02d".format(safe / 60, safe % 60)
    }
}
