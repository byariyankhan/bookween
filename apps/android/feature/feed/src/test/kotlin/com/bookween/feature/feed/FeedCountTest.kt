package com.bookween.feature.feed

import kotlin.test.Test
import kotlin.test.assertEquals

class FeedCountTest {
    @Test
    fun `the card's counts follow post-card's rule, which is NOT the article page's`() {
        // Two different formatters on the same site. The card drops a trailing
        // ".0" and has an M; the article header keeps the zero and has no M.
        // Matching the wrong one would be wrong on whichever screen it was.
        assertEquals("0", formatFeedCount(0))
        assertEquals("999", formatFeedCount(999))
        assertEquals("1K", formatFeedCount(1000))
        assertEquals("1.2K", formatFeedCount(1200))
        assertEquals("12K", formatFeedCount(12_000))
        assertEquals("1M", formatFeedCount(1_000_000))
        assertEquals("1.5M", formatFeedCount(1_500_000))
    }
}
