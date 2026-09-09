package com.bookween.core.model

import kotlin.random.Random

/**
 * A draft's id, minted by the client.
 *
 * `/write` on the site is not a screen. Its entire body is
 * `await requireWriterPage(); redirect(`/write/${uuidv7()}`)` — the id is
 * invented in front of the reader and no row exists until the first autosave
 * upserts one. So the app has to mint the same kind of id: there is no
 * create-draft endpoint anywhere to ask instead.
 *
 * Version 7 rather than 4 because the id is also the sort key of the row it
 * will become — the first 48 bits are the Unix millisecond, so ids sort by
 * when they were made, and Postgres inserts them in ascending order instead of
 * scattering them through the index. RFC 9562 §5.7 is the layout:
 *
 * ```
 *   48 bits  unix_ts_ms          big-endian milliseconds
 *    4 bits  version             0b0111
 *   12 bits  rand_a
 *    2 bits  variant             0b10
 *   62 bits  rand_b
 * ```
 *
 * [mint] takes its clock and its randomness so a test can pin both; nothing
 * about the format is left to be discovered at runtime.
 */
object Uuid7 {

    fun mint(millis: Long = System.currentTimeMillis(), random: Random = Random.Default): String {
        require(millis >= 0) { "a uuid v7 timestamp is milliseconds since the epoch" }
        val bytes = ByteArray(16)

        // The 48-bit timestamp, most significant byte first.
        for (index in 0 until 6) {
            bytes[index] = (millis ushr (8 * (5 - index)) and 0xFF).toByte()
        }

        random.nextBytes(bytes, 6, 16)

        // Version 7 in the high nibble of byte 6, keeping the 4 random bits
        // below it — rand_a is 12 bits, not 8.
        bytes[6] = ((bytes[6].toInt() and 0x0F) or 0x70).toByte()
        // Variant 0b10 in the top two bits of byte 8.
        bytes[8] = ((bytes[8].toInt() and 0x3F) or 0x80).toByte()

        return buildString(36) {
            for (index in bytes.indices) {
                if (index == 4 || index == 6 || index == 8 || index == 10) append('-')
                append(HEX[(bytes[index].toInt() shr 4) and 0x0F])
                append(HEX[bytes[index].toInt() and 0x0F])
            }
        }
    }

    /**
     * Whether a string is a UUID this app would accept as a draft id.
     *
     * The server's own test is `/^[0-9a-f-]{36}$/i` for a series id, and the
     * draft route does not check at all — it upserts whatever arrives as a
     * primary key. So this is the app's own guard on a deep link, not a mirror
     * of a server rule.
     */
    fun looksLikeUuid(value: String): Boolean =
        value.length == 36 && value.matches(SHAPE)

    private val SHAPE =
        Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")

    private const val HEX = "0123456789abcdef"
}
