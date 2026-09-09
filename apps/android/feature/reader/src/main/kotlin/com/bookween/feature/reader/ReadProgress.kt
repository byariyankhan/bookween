package com.bookween.feature.reader

import androidx.compose.foundation.ScrollState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.bookween.core.network.EngagementSource
import com.bookween.core.network.ReadStage
import kotlinx.coroutines.delay

/**
 * The web's own thresholds (`read-progress-tracker.tsx`), to the millisecond.
 *
 * Not re-picked for a phone. They decide what counts as a read for EVERY
 * reader, and a stricter or looser rule on Android would quietly rank the same
 * article differently depending on what someone read it on.
 */
internal const val DWELL_MILLIS = 30_000L
internal const val SCROLL_FRACTION = 0.4f

/** How often the dwell timer ticks. Small enough that 30s means 30s. */
private const val TICK_MILLIS = 1_000L

/**
 * Which stages a read has reached, given how long and how far.
 *
 * Pure, and separate from the composable, because this is the part worth
 * testing: through a composable the dwell clock is a frame clock and the
 * thresholds are a fight, and here they are three arguments.
 *
 * `completed` requires the dwell too — the web's rule, and it is deliberate:
 * flicking to the bottom of an article in two seconds is not finishing it.
 */
internal fun stagesReached(
    dwellMillis: Long,
    maxScrollFraction: Float,
    bottomSeen: Boolean,
): Set<ReadStage> {
    if (dwellMillis < DWELL_MILLIS) return emptySet()
    val stages = mutableSetOf<ReadStage>()
    if (maxScrollFraction >= SCROLL_FRACTION) stages += ReadStage.MEANINGFUL
    if (bottomSeen) stages += ReadStage.COMPLETED
    return stages
}

/**
 * Reports a read as it happens.
 *
 * Nothing did this before. `reportReadProgress` existed, had no caller, and
 * sent a body the route rejected — so an article read on a phone never set
 * `meaningfulAt` or `completedAt` and counted for nothing in the ranking that
 * decides what everyone sees. A read on the web weighs 3 and 5; a read here
 * weighed 0.
 *
 * Dwell is ACTIVE dwell: the timer runs under `repeatOnLifecycle(STARTED)` and
 * stops when the app leaves the screen, the same way the web's pauses when the
 * tab is hidden. An article left open in a pocket does not become a read.
 *
 * [bodyBottom] is the article BODY's bottom in the scroll content, not the
 * page's: the comments and the related list are below it and are not the
 * article. Zero means it has not been measured yet, and nothing is reported
 * until it has.
 */
@Composable
internal fun ReadProgressTracker(
    articleId: String,
    scroll: ScrollState,
    bodyBottom: Int,
    viewportHeight: Int,
    engagement: EngagementSource?,
) {
    if (engagement == null || articleId.isEmpty()) return

    val lifecycleOwner = LocalLifecycleOwner.current
    // Remembered per article: opening a second one starts its own read.
    val sent = remember(articleId) { mutableSetOf<ReadStage>() }
    val furthest = remember(articleId) { FurthestPoint() }

    // The scroll half. Reading the flow rather than the value directly keeps
    // this out of the recomposition path — a tracker that recomposed the
    // article on every pixel of scroll would be its own performance bug.
    LaunchedEffect(articleId) {
        snapshotFlow { scroll.value }.collect { furthest.reached(it) }
    }

    LaunchedEffect(articleId, lifecycleOwner) {
        lifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            var dwell = 0L
            while (true) {
                delay(TICK_MILLIS)
                dwell += TICK_MILLIS
                if (bodyBottom <= 0 || viewportHeight <= 0) continue

                val seen = (furthest.value + viewportHeight).toFloat()
                for (stage in stagesReached(
                    dwellMillis = dwell,
                    maxScrollFraction = (seen / bodyBottom).coerceIn(0f, 1f),
                    bottomSeen = seen >= bodyBottom,
                )) {
                    // Once each. The server ignores a repeat, but a request a
                    // second time is a request for nothing.
                    if (sent.add(stage)) engagement.reportReadProgress(articleId, stage)
                }
            }
        }
    }
}

/** The deepest scroll offset this read reached, which is never given back. */
private class FurthestPoint {
    var value: Int = 0
        private set

    fun reached(offset: Int) {
        if (offset > value) value = offset
    }
}
