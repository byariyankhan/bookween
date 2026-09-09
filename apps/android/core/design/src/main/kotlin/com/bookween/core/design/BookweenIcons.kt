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
}
