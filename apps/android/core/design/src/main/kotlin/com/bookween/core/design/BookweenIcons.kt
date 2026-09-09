package com.bookween.core.design

import androidx.annotation.DrawableRes

/**
 * The site's own icons, as vector drawables.
 *
 * Not Material's. The rule is that Material adapts native MECHANICS — touch
 * targets, insets, gestures, ripple — and Bookween's visual identity stays
 * Bookween's, so these are the exact paths from `components/ui/icons.tsx`
 * rather than the nearest thing in `material-icons`. Which is also the
 * cheaper answer: `material-icons-extended` took the APK from 9.7 to 17.0 MB
 * for two icons; these files are about a kilobyte each.
 */
object BookweenIcons {
    @DrawableRes val logo: Int = R.drawable.ic_bookween_logo
    @DrawableRes val home: Int = R.drawable.ic_home
    @DrawableRes val search: Int = R.drawable.ic_search
    @DrawableRes val pencil: Int = R.drawable.ic_pencil
    @DrawableRes val envelope: Int = R.drawable.ic_envelope
    @DrawableRes val users: Int = R.drawable.ic_users
    @DrawableRes val bell: Int = R.drawable.ic_bell
    @DrawableRes val person: Int = R.drawable.ic_person

    // The editor's toolbar. Stroked rather than filled, which is why they
    // carry an explicit stroke width here and the eight above do not: the
    // site's icon set draws them with `fill: none; stroke: currentColor`.
    @DrawableRes val link: Int = R.drawable.ic_link
    @DrawableRes val image: Int = R.drawable.ic_image

    // The engagement row. `ArticleEngagementIcon` is the ONE place the site
    // draws these, for a reason it learned the hard way — a report flag once
    // lived inside a `md:hidden` branch, so a desktop reader could not report
    // a comment at all. Same rule here: one set, drawn once.
    @DrawableRes val thumbsUp: Int = R.drawable.ic_thumbs_up
    @DrawableRes val comment: Int = R.drawable.ic_comment
    @DrawableRes val bookmark: Int = R.drawable.ic_bookmark
    @DrawableRes val bookmarkFilled: Int = R.drawable.ic_bookmark_filled
    @DrawableRes val share: Int = R.drawable.ic_share

    /**
     * The article byline's view count. Stroked, at 24 — a different eye from
     * the feed card's, which the site draws filled at 16x10 because a 1.75
     * stroke vanishes at 11px. Both are here because both are on the site.
     */
    @DrawableRes val eye: Int = R.drawable.ic_eye

    /**
     * Back.
     *
     * Material's own arrow was here, and it was the wrong call: the touch
     * target is a native mechanic and belongs to Material, but the GLYPH is
     * visual identity and belongs to the site. This is the site's, mirrored
     * automatically for a right-to-left layout the way Material's was.
     */
    @DrawableRes val arrowLeft: Int = R.drawable.ic_arrow_left

    /** Clears the search box, exactly where the site draws it. */
    @DrawableRes val close: Int = R.drawable.ic_x

    /**
     * The message composer's send button.
     *
     * It was the CHARACTER `→` — not an icon at all, so it took the text
     * face, the wrong weight and the wrong optical size, and looked
     * nothing like the paper plane the site draws.
     */
    @DrawableRes val send: Int = R.drawable.ic_send

    /** A reader's activity card: what they read, and for how long. */
    @DrawableRes val openBook: Int = R.drawable.ic_open_book
    @DrawableRes val clock: Int = R.drawable.ic_clock

    /** The place under a profile name, and the membership card's crown. */
    @DrawableRes val mapPin: Int = R.drawable.ic_map_pin
    @DrawableRes val crown: Int = R.drawable.ic_crown

    /**
     * The account menu's own rows, in the site's order.
     *
     * These are the last icons the app was missing, and the reason the menu
     * itself was missing with them: `mobile-profile-popup.tsx` draws twelve
     * rows and the app had five of the twelve marks.
     */
    @DrawableRes val gear: Int = R.drawable.ic_gear
    @DrawableRes val monetization: Int = R.drawable.ic_monetization
    @DrawableRes val helpCircle: Int = R.drawable.ic_help_circle
    @DrawableRes val lightbulb: Int = R.drawable.ic_lightbulb
    @DrawableRes val flag: Int = R.drawable.ic_flag
    @DrawableRes val infoCircle: Int = R.drawable.ic_info_circle
    @DrawableRes val logOut: Int = R.drawable.ic_log_out

    /** The mark at the end of every row that opens something. */
    @DrawableRes val chevronRight: Int = R.drawable.ic_chevron_right

    /** The feed card's stats row, as `post-card.tsx` draws it. */
    @DrawableRes val cardEye: Int = R.drawable.ic_card_eye
    @DrawableRes val cardLike: Int = R.drawable.ic_card_like
    @DrawableRes val cardComment: Int = R.drawable.ic_card_comment
    @DrawableRes val cardCalendar: Int = R.drawable.ic_card_calendar
}
