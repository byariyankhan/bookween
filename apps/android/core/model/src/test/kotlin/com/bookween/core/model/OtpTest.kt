package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals

/** The same table `apps/web/src/lib/auth-otp.test.ts` holds, in Kotlin. */
class OtpTest {

    @Test
    fun `it keeps digits and drops everything else`() {
        assertEquals("12345", Otp.normalize("12a3-4 5"))
        assertEquals("", Otp.normalize("abc"))
        assertEquals("", Otp.normalize(""))
    }

    @Test
    fun `it never accepts more than a full code, however it arrives`() {
        assertEquals(Otp.LENGTH, Otp.normalize("12345678901").length)
        // The realistic paste: a code copied with the sentence around it.
        assertEquals("5803124", Otp.normalize("Your code is 5803124, it expires soon"))
    }

    /**
     * A Bengali number row types ৫, not 5. The web drops it, because
     * JavaScript's `\d` is ASCII-only. A naive Kotlin port does something
     * worse than dropping it — `Char.isDigit` is Unicode-aware, so it KEEPS ৫
     * and sends it to a server that reads ASCII, refusing a code the reader
     * entered correctly.
     *
     * So it is mapped: ৫ means 5, and the code goes out as the server reads it.
     */
    @Test
    fun `a Bengali numeral is the digit it means`() {
        assertEquals("5803124", Otp.normalize("৫৮০৩১২৪"))
        assertEquals("5588", Otp.normalize("৫5৮8"))
        // Mixed scripts, and the length cap still counts real digits.
        assertEquals("1234567", Otp.normalize("১2৩4৫6৭8৯"))
    }

    @Test
    fun `nothing but a digit gets through, in any script`() {
        assertEquals("", Otp.normalize("abc"))
        assertEquals("", Otp.normalize("।॥—"))
        assertEquals("", Otp.normalize("৫৮০৩১২৪".map { ' ' }.joinToString("")))
    }

    @Test
    fun `the countdown pads both halves, so 59 seconds is not 0 colon 59`() {
        assertEquals("00:59", Otp.countdown(59))
        assertEquals("01:00", Otp.countdown(60))
        assertEquals("00:05", Otp.countdown(5))
    }

    @Test
    fun `it floors at zero rather than counting backwards past it`() {
        assertEquals("00:00", Otp.countdown(0))
        assertEquals("00:00", Otp.countdown(-3))
    }
}
