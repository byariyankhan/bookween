package com.bookween.core.model

import java.math.BigDecimal
import java.math.RoundingMode

/**
 * Prices, the way `lib/currency.ts` writes and reads them.
 *
 * Every amount on this platform is integer CENTS — money and floating point
 * do not mix — and there is exactly one way to turn cents into the string a
 * reader sees. Two of them is how a writer's profile comes to say "$100.00"
 * where the membership card says "$100".
 */
object Money {

    /**
     * `formatUsdCents` — "$5" for a whole dollar, "$4.99" otherwise.
     *
     * The trimmed ".00" is deliberate on the site and easy to get wrong here:
     * a fixed two decimals reads as a precision the price does not have, and
     * this app printed "$100.00/mo" on a profile whose page said "$100/mo".
     *
     * A negative keeps the site's own shape, sign after the dollar ("$-1"),
     * because the earnings ledger prints adjustments with it and the two
     * screens have to agree.
     */
    fun usd(cents: Int): String {
        val dollars = BigDecimal(cents).movePointLeft(2)
        return if (cents % 100 == 0) "$" + dollars.setScale(0, RoundingMode.UNNECESSARY).toPlainString()
        else "$" + dollars.setScale(2, RoundingMode.UNNECESSARY).toPlainString()
    }

    /**
     * `parseUsdToCents` — "1", "1.99", ".99", " 2.50 " and nothing else.
     *
     * Null for anything that is not a plain amount with at most two decimals,
     * which is the site's own rule: "0.999" is rejected rather than rounded,
     * so a writer is told rather than charged something they did not type.
     */
    fun parseUsd(input: String): Int? {
        val trimmed = input.trim()
        if (trimmed.isEmpty() || trimmed == ".") return null
        if (!AMOUNT.matches(trimmed)) return null
        return BigDecimal(trimmed).movePointRight(2).setScale(0, RoundingMode.HALF_UP).toInt()
    }

    private val AMOUNT = Regex("""^\d*(\.\d{1,2})?$""")
}
