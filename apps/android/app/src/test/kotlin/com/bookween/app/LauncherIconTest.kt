package com.bookween.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import androidx.core.content.ContextCompat
import androidx.test.core.app.ApplicationProvider
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.math.hypot
import kotlin.test.assertTrue

/**
 * The mark, inside every mask a launcher can cut.
 *
 * An adaptive icon is 108 wide and the launcher keeps as little as a 66-wide
 * CIRCLE of it: the outer 18 on each side is bleed, and a round mask takes the
 * corners of the 72 square inside that. The mark was drawn 60 wide, which put
 * its furthest painted pixel 37.85 from the centre — past the 36 of the mask
 * itself — so on a round-icon launcher the book's outer edges were cut off
 * flat. The founder photographed it on 2026-09-10.
 *
 * This measures PAINTED PIXELS rather than path data, which is the same
 * distinction that caused the bug: the top of the book is a curve that never
 * reaches its own control points, so the generator's bounds were 7 units
 * taller than the drawing and left it sitting below centre.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class LauncherIconTest {

    /** The adaptive icon's own units, rendered 4x for a sub-unit measurement. */
    private val canvas = 108.0
    private val size = 432

    private class Ink(val left: Double, val top: Double, val right: Double, val bottom: Double, val furthest: Double)

    private fun ink(): Ink {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        ContextCompat.getDrawable(context, R.drawable.ic_launcher_foreground)!!.apply {
            setBounds(0, 0, size, size)
            draw(Canvas(bitmap))
        }
        val scale = size / canvas
        var left = size; var top = size; var right = -1; var bottom = -1
        var furthest = 0.0
        for (y in 0 until size) {
            for (x in 0 until size) {
                if (Color.alpha(bitmap.getPixel(x, y)) <= 8) continue
                if (x < left) left = x
                if (x > right) right = x
                if (y < top) top = y
                if (y > bottom) bottom = y
                val distance = hypot((x + 0.5) / scale - 54.0, (y + 0.5) / scale - 54.0)
                if (distance > furthest) furthest = distance
            }
        }
        return Ink(left / scale, top / scale, (right + 1) / scale, (bottom + 1) / scale, furthest)
    }

    @Test
    fun `no part of the mark leaves the safe circle`() {
        val ink = ink()

        // 33 is the radius of the 66-wide circle Android guarantees every mask
        // keeps. Under it, no launcher can cut the mark; over it, some do.
        assertTrue(
            ink.furthest <= 33.0,
            "the mark reaches ${"%.2f".format(ink.furthest)} from the centre, and a mask keeps 33",
        )
    }

    @Test
    fun `the mark is centred on the icon`() {
        val ink = ink()

        val centreX = (ink.left + ink.right) / 2
        val centreY = (ink.top + ink.bottom) / 2
        assertTrue(kotlin.math.abs(centreX - 54.0) < 0.5, "off centre horizontally: $centreX")
        assertTrue(kotlin.math.abs(centreY - 54.0) < 0.5, "off centre vertically: $centreY")
    }

    @Test
    fun `the green around it is the margin the brand asset draws`() {
        val ink = ink()

        // In asset/Logo.png the book spans 66.5% of the tile. A launcher shows
        // 72 of the 108, so the same mark is 47.9 wide here. Wider than 50 and
        // the green margin the logo is drawn with starts closing up; this is
        // what the founder's report was actually about.
        val width = ink.right - ink.left
        assertTrue(width in 45.0..50.0, "the mark is $width wide, and the asset's proportion is 47.9")
    }
}
