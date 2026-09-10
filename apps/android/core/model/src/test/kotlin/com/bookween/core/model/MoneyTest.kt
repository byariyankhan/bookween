package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

/** `lib/currency.test.ts`, ported case for case. */
class MoneyTest {

    @Test
    fun `a whole dollar loses its decimals, and nothing else does`() {
        assertEquals("$1", Money.usd(100))
        assertEquals("$10", Money.usd(1000))
        assertEquals("$100", Money.usd(10000))
        assertEquals("$1.99", Money.usd(199))
        assertEquals("$1.50", Money.usd(150))
        assertEquals("$0", Money.usd(0))
    }

    /** The ledger's adjustments are negative, and the site writes them "$-1". */
    @Test
    fun `a negative keeps the site's own shape`() {
        assertEquals("$-1", Money.usd(-100))
        assertEquals("$-1.25", Money.usd(-125))
    }

    @Test
    fun `the shapes a writer actually types are accepted`() {
        assertEquals(100, Money.parseUsd("1"))
        assertEquals(199, Money.parseUsd("1.99"))
        assertEquals(99, Money.parseUsd(".99"))
        assertEquals(250, Money.parseUsd(" 2.50 "))
    }

    /** Rejected rather than rounded: a writer is told, not charged. */
    @Test
    fun `anything else is null`() {
        assertNull(Money.parseUsd(""))
        assertNull(Money.parseUsd("."))
        assertNull(Money.parseUsd("free"))
        assertNull(Money.parseUsd("0.999"))
        assertNull(Money.parseUsd("-1"))
        assertNull(Money.parseUsd("1,99"))
        assertNull(Money.parseUsd("$1.99"))
    }
}
