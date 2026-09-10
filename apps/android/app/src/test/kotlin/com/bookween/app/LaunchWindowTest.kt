package com.bookween.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.drawable.Drawable
import androidx.compose.ui.graphics.toArgb
import androidx.core.content.ContextCompat
import androidx.test.core.app.ApplicationProvider
import com.bookween.tokens.BookweenPalette
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals

/**
 * What the app looks like before it has drawn anything.
 *
 * Between the launcher's tap and Compose's first frame the SYSTEM owns the
 * screen, and what it paints there comes from the activity's theme. With no
 * `windowBackground` set that was Material's dark grey with the launcher icon
 * on it, so the app opened on a static icon for a few frames and only then
 * reached the green screen where the mark draws itself. The founder reported
 * it on 2026-09-10: "প্রথম ১/৪ ফ্রেমে এই আইকন টা আসে, এর পর এনিমেটেড".
 *
 * The fix is that all three grounds — the launcher tile, the launch window and
 * the opening screen — are the one colour, and the splash draws no icon of its
 * own. This measures the PAINTED pixel of each drawable rather than trusting
 * the attribute to point somewhere sensible, and compares it against the
 * design token the opening screen itself uses, so the three cannot drift.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class LaunchWindowTest {

    private fun context(): Context = ApplicationProvider.getApplicationContext<Context>().also {
        it.setTheme(R.style.Theme_Bookween)
    }

    /** The single pixel a flat drawable paints, as an ARGB int. */
    private fun paints(drawable: Drawable): Int {
        val bitmap = Bitmap.createBitmap(8, 8, Bitmap.Config.ARGB_8888)
        drawable.setBounds(0, 0, 8, 8)
        drawable.draw(Canvas(bitmap))
        return bitmap.getPixel(4, 4)
    }

    private fun themeDrawable(context: Context, attribute: Int): Drawable? {
        val attributes = context.theme.obtainStyledAttributes(intArrayOf(attribute))
        return try {
            attributes.getDrawable(0)
        } finally {
            attributes.recycle()
        }
    }

    @Test
    fun `the icon's ground is the accent token`() {
        val icon = ContextCompat.getColor(context(), R.color.ic_launcher_background)
        assertEquals(
            BookweenPalette.accent.toArgb(),
            icon,
            "the launcher icon's background must be the accent token, " +
                "which is the green the opening screen draws on",
        )
    }

    /** minSdk, where there is no system splash and `windowBackground` is all there is. */
    @Config(sdk = [26])
    @Test
    fun `the launch window is that same green`() {
        val context = context()
        val window = themeDrawable(context, android.R.attr.windowBackground)
            ?: error("Theme.Bookween sets no windowBackground, so the system picks the parent's dark grey")
        assertEquals(
            BookweenPalette.accent.toArgb(),
            paints(window),
            "the window the system paints before Compose draws must be the opening screen's green",
        )
    }

    /** The first Android that composes a splash of its own, ignoring the above. */
    @Config(sdk = [31])
    @Test
    fun `the Android 12 splash is that green and draws no icon`() {
        val context = context()
        val splash = themeDrawable(context, android.R.attr.windowSplashScreenBackground)
            ?: error("Theme.Bookween sets no windowSplashScreenBackground on API 31+")
        assertEquals(
            BookweenPalette.accent.toArgb(),
            paints(splash),
            "the Android 12 splash composes its own screen; windowBackground does not reach it",
        )

        val mark = themeDrawable(context, android.R.attr.windowSplashScreenAnimatedIcon)
            ?: error("Theme.Bookween sets no windowSplashScreenAnimatedIcon, so the system draws the launcher icon")
        assertEquals(
            0,
            Color.alpha(paints(mark)),
            "the splash must draw nothing on the green: the mark's entrance is the animation's",
        )
    }
}
