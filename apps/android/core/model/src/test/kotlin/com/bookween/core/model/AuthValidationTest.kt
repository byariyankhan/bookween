package com.bookween.core.model

import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class AuthValidationTest {

    private val today = LocalDate.of(2026, 9, 9)

    /**
     * The rule this file was ported from rejected every one of these. Porting
     * it is what found that; the web now carries the fix too.
     */
    @Test
    fun `a Bengali name is a name`() {
        for (name in listOf("আরিয়ান", "খান", "রহিম", "আকাশ", "সুমাইয়া", "মোহাম্মদ", "চৌধুরী")) {
            assertNull(AuthValidation.name(name, "First name"), "rejected $name")
        }
    }

    @Test
    fun `so are the names the web's own pattern was written for`() {
        assertNull(AuthValidation.name("O'Neill", "Last name"))
        assertNull(AuthValidation.name("Müller", "Last name"))
        assertNull(AuthValidation.name("Jean-Luc", "First name"))
        assertNull(AuthValidation.name("  Ariyan  ", "First name"))
    }

    @Test
    fun `a name needs two letters and nothing but letters`() {
        assertEquals("Enter your first name.", AuthValidation.name("   ", "First name"))
        assertEquals("First name must be at least 2 letters.", AuthValidation.name("A", "First name"))
        // One Bengali letter is one letter, however many bytes it is.
        assertEquals("First name must be at least 2 letters.", AuthValidation.name("অ", "First name"))
        assertEquals("Last name can only contain letters.", AuthValidation.name("Khan2", "Last name"))
        assertEquals("Last name can only contain letters.", AuthValidation.name("Khan!", "Last name"))
        // A separator has to join two letters, not trail them.
        assertEquals("Last name can only contain letters.", AuthValidation.name("Khan-", "Last name"))
    }

    @Test
    fun `email is the shape the web accepts, no more and no less`() {
        assertNull(AuthValidation.email("ariyanfiles@gmail.com"))
        assertNull(AuthValidation.email("  hi@ariyankhan.com  "))
        assertEquals("Enter a valid email address.", AuthValidation.email("ariyan@gmail"))
        assertEquals("Enter a valid email address.", AuthValidation.email("ariyan.gmail.com"))
        assertEquals("Enter a valid email address.", AuthValidation.email("ari yan@gmail.com"))
        assertEquals("Enter a valid email address.", AuthValidation.email(""))
    }

    @Test
    fun `sign-up wants eight characters, sign-in only wants one`() {
        assertEquals("Password must be at least 8 characters.", AuthValidation.signUpPassword("short12"))
        assertNull(AuthValidation.signUpPassword("longenough"))
        assertEquals("Enter your password.", AuthValidation.signInPassword(""))
        assertNull(AuthValidation.signInPassword("x"))
    }

    @Test
    fun `a date that is not a date is refused, not rolled forward`() {
        assertEquals(LocalDate.of(1990, 5, 20), AuthValidation.parseDateOfBirth("20/05/1990"))
        assertEquals(LocalDate.of(1990, 5, 20), AuthValidation.parseDateOfBirth(" 20 / 5 / 1990 "))
        // 31 February is not 3 March.
        assertNull(AuthValidation.parseDateOfBirth("31/02/2000"))
        assertNull(AuthValidation.parseDateOfBirth("20/13/1990"))
        assertNull(AuthValidation.parseDateOfBirth("1990-05-20"))
    }

    @Test
    fun `thirteen today is old enough, thirteen tomorrow is not`() {
        assertNull(AuthValidation.dateOfBirth("09/09/2013", today))
        assertEquals(
            "You must be at least 13 years old.",
            AuthValidation.dateOfBirth("10/09/2013", today),
        )
    }

    @Test
    fun `an empty date and a misspelt one say different things`() {
        assertEquals("Enter your date of birth.", AuthValidation.dateOfBirth("  ", today))
        assertEquals("Use DD / MM / YYYY.", AuthValidation.dateOfBirth("20 May 1990", today))
    }

    /**
     * The one that costs a day in Dhaka. Local midnight serialised from
     * UTC+6 is the previous calendar date; the web carries the same fix and a
     * migration named after the bug it caused.
     */
    @Test
    fun `the date of birth is sent as UTC midnight`() {
        assertEquals(
            "1990-05-20T00:00:00.000Z",
            AuthValidation.dateOfBirthForRequest(LocalDate.of(1990, 5, 20)),
        )
    }
}
