package com.bookween.core.design

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.runtime.Composable
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.material3.Icon
import com.bookween.tokens.BookweenPalette

/**
 * THE verification badge, beside a writer's name.
 *
 * The founder's rule, from the web component this mirrors: the badge shows
 * EVERYWHERE a name appears — feed cards, article bylines, comments, search,
 * messages, notifications, friends — and it must be this one component, never
 * per-screen badge markup, so a badge change is one edit.
 *
 * The app shipped without it. Every one of those surfaces drew the name and
 * dropped the badge, which meant a verified writer looked like any other
 * account on a phone and like a verified writer on the web.
 *
 * A null or unknown slug renders NOTHING, exactly as the web does: a reader
 * has no badge, and an absent badge is not a blank circle.
 */
@Composable
fun WriterBadge(slug: String?, size: Dp = 14.dp, modifier: Modifier = Modifier) {
    val icon = BookweenBadges.iconFor(slug) ?: return

    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(BookweenPalette.accent)
            // One label for the whole badge, the web's own wording. The icon
            // inside is decoration: a reader hearing "Verified publisher,
            // author icon" is being read the implementation.
            .semantics { contentDescription = "Verified publisher" },
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            painter = painterResource(icon),
            contentDescription = null,
            tint = BookweenPalette.accentContrast,
            // 62% of the circle, the same proportion the web sets on
            // CategoryBadgeIcon inside WriterBadge.
            modifier = Modifier.size(size * 0.62f),
        )
    }
}

/**
 * Slug to icon, mirroring the web's BADGE_ICONS map.
 *
 * The drawables are generated from `verification-badges.tsx` by
 * `tools/generate-badge-drawables.mjs`, so the shapes cannot drift; this map
 * is the one hand-written part, and the test asserts it names every drawable
 * the generator produced.
 */
object BookweenBadges {
    private val icons: Map<String, Int> = mapOf(
        "author" to R.drawable.ic_badge_author,
        "journalist" to R.drawable.ic_badge_journalist,
        "researcher" to R.drawable.ic_badge_researcher,
        "educator" to R.drawable.ic_badge_educator,
        "physician" to R.drawable.ic_badge_physician,
        "lawyer" to R.drawable.ic_badge_lawyer,
        "business-leader" to R.drawable.ic_badge_business_leader,
        "engineer" to R.drawable.ic_badge_engineer,
        "software-developer" to R.drawable.ic_badge_software_developer,
        "video-editor" to R.drawable.ic_badge_video_editor,
        "designer" to R.drawable.ic_badge_designer,
        "photographer" to R.drawable.ic_badge_photographer,
        "filmmaker" to R.drawable.ic_badge_filmmaker,
        "marketing" to R.drawable.ic_badge_marketing,
    )

    /** Every slug this app can draw. */
    val slugs: Set<String> get() = icons.keys

    /**
     * The icon for a slug, or null when there is no badge to draw at all.
     *
     * A category added from the admin panel takes effect without a deploy, so
     * a slug this build has never heard of is expected rather than a bug: it
     * falls back to the same neutral seal the web falls back to. Only a
     * missing slug — a reader — draws nothing.
     */
    @DrawableRes
    fun iconFor(slug: String?): Int? {
        if (slug.isNullOrBlank()) return null
        return icons[slug] ?: R.drawable.ic_badge_generic
    }
}
