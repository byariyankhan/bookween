package com.bookween.core.design

import android.provider.Settings
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import com.bookween.tokens.BookweenPalette
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * The mark, drawing itself — `animated-book-logo.tsx`.
 *
 * The web has played this since the navbar was built: six pages turn from the
 * left half to the right, one after another, and then the book rests. The app
 * drew the finished book instead, on every surface the web animates — the
 * founder asked for the animation on 2026-09-10.
 *
 * It is the SAME animation, not a version of it: [BookweenLogoArt] is
 * generated from `bookween-logo.json`, the file lottie-web itself reads, and
 * the generator refuses to emit anything it cannot express.
 *
 * The rhythm is the site's too: one pass, then four seconds of the finished
 * book, then again. A logo that redraws itself every two seconds in the
 * corner of every screen is a distraction; the site knows that and waits.
 */
@Composable
fun AnimatedBookLogo(
    modifier: Modifier = Modifier,
    colour: Color = BookweenPalette.text,
    /** The site's own pause between passes. */
    restMillis: Int = 4000,
    /**
     * False draws the finished book and starts nothing.
     *
     * A screen that is about to be left, or one carrying several of these,
     * can say so; the phone's own "remove animations" setting says it for
     * every caller.
     */
    animate: Boolean = true,
) {
    val pages = remember {
        BookweenLogoArt.pages.map { PathParser().parsePathString(it).toPath() }
    }
    val turning = remember { Path() }

    val passMillis = (BookweenLogoArt.FRAMES * 1000f / BookweenLogoArt.FPS).roundToInt()
    val cycleMillis = passMillis + restMillis
    val still = !animate || !animationsAreOn()

    val transition = rememberInfiniteTransition(label = "bookween-logo")
    val elapsed by transition.animateFloat(
        initialValue = 0f,
        targetValue = cycleMillis.toFloat(),
        animationSpec = infiniteRepeatable(
            // Linear, because the easing lives inside the keyframes: this is a
            // clock, not a motion.
            animation = tween(cycleMillis, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "bookween-logo",
    )

    Canvas(modifier.clearAndSetSemantics { }) {
        // The artwork is a 500 square; it is drawn as large as fits, centred,
        // which is what the site's SVG does inside its own box.
        val scale = min(size.width, size.height) / BookweenLogoArt.VIEWPORT
        val stroke = Stroke(
            width = BookweenLogoArt.STROKE,
            cap = StrokeCap.Round,
            join = StrokeJoin.Round,
        )
        withTransform({
            translate(
                (size.width - BookweenLogoArt.VIEWPORT * scale) / 2,
                (size.height - BookweenLogoArt.VIEWPORT * scale) / 2,
            )
            scale(scale, scale, pivot = Offset.Zero)
        }) {
            // The two halves are always there — a turning page lands on top of
            // the right one, which is why the flip has somewhere to arrive.
            for (page in pages) drawPath(page, colour, style = stroke)
            if (still) return@withTransform

            val frame = elapsed / 1000f * BookweenLogoArt.FPS
            for (start in BookweenLogoArt.turnStarts) {
                val local = frame - start
                if (local < 0f || local >= BookweenLogoArt.TURN_FRAMES) continue
                shapeTurningPage(turning, local)
                drawPath(turning, colour, style = stroke)
            }
        }
    }
}

/**
 * One page, part-way through its turn, written into [path].
 *
 * Four vertices and their tangents, interpolated between the two keyframes
 * this frame falls between, with the keyframe pair's own bezier easing. The
 * tangents are relative to their vertex, which is Lottie's convention and the
 * reason this is not a plain lerp of a path string.
 */
private fun shapeTurningPage(path: Path, frame: Float) {
    val keys = BookweenLogoArt.turn
    var index = 0
    while (index < keys.size - 2 && frame >= keys[index + 1].atFrame) index++
    val from = keys[index]
    val to = keys[index + 1]
    val span = (to.atFrame - from.atFrame).toFloat()
    val progress = ((frame - from.atFrame) / span).coerceIn(0f, 1f)
    val eased = ease(BookweenLogoArt.turnEasing[index], progress)

    fun at(values: FloatArray, other: FloatArray, i: Int) =
        values[i] + (other[i] - values[i]) * eased

    fun vertex(i: Int) = Offset(
        BookweenLogoArt.ORIGIN_X + at(from.vertices, to.vertices, i * 2),
        BookweenLogoArt.ORIGIN_Y + at(from.vertices, to.vertices, i * 2 + 1),
    )

    fun outOf(i: Int) = Offset(
        at(from.outTangents, to.outTangents, i * 2),
        at(from.outTangents, to.outTangents, i * 2 + 1),
    )

    fun into(i: Int) = Offset(
        at(from.inTangents, to.inTangents, i * 2),
        at(from.inTangents, to.inTangents, i * 2 + 1),
    )

    path.reset()
    val first = vertex(0)
    path.moveTo(first.x, first.y)
    for (segment in 0 until 3) {
        val start = vertex(segment)
        val end = vertex(segment + 1)
        val control1 = start + outOf(segment)
        val control2 = end + into(segment + 1)
        path.cubicTo(control1.x, control1.y, control2.x, control2.y, end.x, end.y)
    }
}

/**
 * A CSS-style cubic bezier, solved for y at x.
 *
 * Lottie writes its easing the way CSS does — two control points with the
 * ends pinned at (0,0) and (1,1) — so this is the same Newton-then-bisect
 * solve a browser runs, and the reason the app's flip has the site's timing
 * rather than a linear approximation of it.
 */
private fun ease(curve: FloatArray, x: Float): Float {
    if (x <= 0f) return 0f
    if (x >= 1f) return 1f
    val (x1, y1, x2, y2) = curve
    fun bezier(a: Float, b: Float, t: Float): Float {
        val inverse = 1 - t
        return 3 * inverse * inverse * t * a + 3 * inverse * t * t * b + t * t * t
    }

    var t = x
    repeat(8) {
        val error = bezier(x1, x2, t) - x
        if (abs(error) < 1e-4f) return bezier(y1, y2, t)
        // The derivative of the x curve; flat enough and Newton is no use, so
        // the bisection below finishes the job.
        val inverse = 1 - t
        val slope = 3 * inverse * inverse * x1 + 6 * inverse * t * (x2 - x1) + 3 * t * t * (1 - x2)
        if (abs(slope) < 1e-6f) return@repeat
        t -= error / slope
    }

    var low = 0f
    var high = 1f
    t = x
    repeat(20) {
        val current = bezier(x1, x2, t)
        if (abs(current - x) < 1e-4f) return bezier(y1, y2, t)
        if (current < x) low = t else high = t
        t = (low + high) / 2
    }
    return bezier(y1, y2, t)
}

private operator fun FloatArray.component4() = this[3]

/**
 * Whether this phone plays animations at all.
 *
 * Android's own switch, in Accessibility and again in Developer options: with
 * animations off, `ANIMATOR_DURATION_SCALE` is 0 and every framework
 * animation is skipped. The web reads `prefers-reduced-motion` for the same
 * reason and shows the finished book; this is that reader.
 */
@Composable
private fun animationsAreOn(): Boolean {
    if (LocalInspectionMode.current) return false
    val resolver = LocalContext.current.contentResolver
    return remember(resolver) {
        Settings.Global.getFloat(resolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) != 0f
    }
}
