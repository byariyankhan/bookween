package com.bookween.core.design

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.dp
import com.bookween.tokens.BookweenPalette

/**
 * One bone of a loading skeleton, shimmering.
 *
 * The site's `.skeleton-bone` / `.skeleton-bone-strong`: a 200%-wide gradient
 * of base → sheen → base swept across the shape over 1500ms, ease-in-out,
 * forever. Two shades, and which one a bone uses says what it is standing in
 * for — a title, an avatar and an active tab are bright; everything quieter
 * is dim.
 *
 * The four colours are design TOKENS (`--color-bone`, `--color-bone-sheen`
 * and their strong pair), generated from the web's own stylesheet. They were
 * literal hexes on the site once and a repaint left them behind twice, so
 * every loading screen shimmered blue on a grey page. Naming a colour here
 * would be making that mistake a third time, in a second language.
 */
@Composable
fun Bone(
    modifier: Modifier = Modifier,
    strong: Boolean = false,
    shape: Shape = BoneShape,
) {
    val base = if (strong) BookweenPalette.boneStrong else BookweenPalette.bone
    val sheen = if (strong) BookweenPalette.boneStrongSheen else BookweenPalette.boneSheen
    val sweep = rememberShimmer()
    Box(
        modifier
            .clip(shape)
            // drawBehind, not a background(): the brush depends on the bone's
            // own measured width, which a modifier chain does not know until
            // the draw pass. Reading the animation HERE also keeps the frames
            // in the draw phase — nothing recomposes 60 times a second.
            .drawBehind {
                val travel = size.width * 2f
                val start = -travel + sweep.value * (travel * 2f)
                drawRect(
                    Brush.linearGradient(
                        0f to base,
                        0.5f to sheen,
                        1f to base,
                        start = Offset(start, 0f),
                        end = Offset(start + travel, 0f),
                    ),
                )
            },
    )
}

/**
 * The one sweep every bone on a screen shares.
 *
 * Hoisted so a screen of forty bones runs one animation rather than forty
 * unsynchronised ones — the site gets that for free, because one CSS
 * animation with one duration starts every element on the same clock.
 */
@Composable
fun rememberShimmer(): State<Float> {
    val transition = rememberInfiniteTransition(label = "shimmer")
    return transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            // 1500ms `ease-in-out`, which is cubic-bezier(.42, 0, .58, 1) —
            // not Compose's FastOutSlowIn, which is a different curve.
            animation = tween(1500, easing = CubicBezierEasing(0.42f, 0f, 0.58f, 1f)),
            repeatMode = RepeatMode.Restart,
        ),
        label = "shimmer",
    )
}

/** `rounded-xs`, which is what almost every bone on the site is. */
val BoneShape = RoundedCornerShape(4.dp)
