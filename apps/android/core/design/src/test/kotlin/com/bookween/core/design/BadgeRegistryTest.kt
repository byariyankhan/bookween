package com.bookween.core.design

import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull

/**
 * Every badge the generator drew is a badge the app can draw.
 *
 * The drawables come from `verification-badges.tsx` through
 * `tools/generate-badge-drawables.mjs`; the slug map in [BookweenBadges] is
 * the one hand-written half, so it is the half that can silently fall behind.
 * Add a category on the web, regenerate, forget the map, and the new badge
 * quietly renders as the generic seal on every phone — visible to nobody until
 * a verified writer of that category complains.
 */
@RunWith(RobolectricTestRunner::class)
class BadgeRegistryTest {

    /** Every `ic_badge_*` in the resources, by name. */
    private fun generated(): Set<String> =
        R.drawable::class.java.fields
            .map { it.name }
            .filter { it.startsWith("ic_badge_") }
            .toSet()

    @Test
    fun `the map names every generated badge except the fallback`() {
        val mapped = BookweenBadges.slugs.map { "ic_badge_" + it.replace('-', '_') }.toSet()
        // The seal is deliberately not in the map: it is what an UNKNOWN slug
        // falls back to, so mapping it would give it a slug of its own.
        assertEquals(generated() - "ic_badge_generic", mapped)
    }

    @Test
    fun `a known slug draws its own icon and not the seal`() {
        val author = BookweenBadges.iconFor("author")
        assertNotNull(author)
        assertEquals(R.drawable.ic_badge_author, author)
        assertEquals(R.drawable.ic_badge_lawyer, BookweenBadges.iconFor("lawyer"))
    }

    /**
     * A category added from the admin panel takes effect with no deploy, so a
     * slug this build has never heard of is expected rather than a bug. The
     * web falls back to the seal; so does this.
     */
    @Test
    fun `a slug this build has never heard of falls back to the seal`() {
        assertEquals(R.drawable.ic_badge_generic, BookweenBadges.iconFor("astronaut"))
    }

    /** A reader has no badge, and an absent badge is not a blank circle. */
    @Test
    fun `no slug draws nothing at all`() {
        assertNull(BookweenBadges.iconFor(null))
        assertNull(BookweenBadges.iconFor(""))
        assertNull(BookweenBadges.iconFor("   "))
    }
}
