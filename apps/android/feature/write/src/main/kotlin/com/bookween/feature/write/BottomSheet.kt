package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import com.bookween.tokens.BookweenPalette
import kotlin.math.roundToInt

/**
 * The sheet the site's `MobileBottomSheet` draws, with its own dismissals.
 *
 * The 96 is not Android's. Material's sheet closes at its own threshold and a
 * fraction of its own height; `mobile-bottom-sheet.tsx:46` closes at a
 * downward drag of 96 CSS pixels and snaps back below that, so 96.dp it is —
 * a reader who learned the gesture on the site finds the same gesture here.
 *
 * Upward drag does nothing, exactly as the web clamps the offset to >= 0.
 */
@Composable
fun BookweenBottomSheet(
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    scrimLabel: String,
    minHeight: androidx.compose.ui.unit.Dp = 0.dp,
    tag: String? = null,
    scrimTag: String? = null,
    content: @Composable () -> Unit,
) {
    val density = LocalDensity.current
    val thresholdPx = with(density) { DISMISS_THRESHOLD.toPx() }
    var offset by remember { mutableFloatStateOf(0f) }

    Box(modifier = modifier.fillMaxSize()) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.55f))
                // A button on the web, with an aria-label. Here the same
                // thing: a tap target that announces what it does, so a
                // screen reader is not left with an unnamed rectangle.
                .semantics { contentDescription = scrimLabel }
                .clickable(onClick = onDismiss)
                .then(if (scrimTag != null) Modifier.testTag(scrimTag) else Modifier),
        )
        // The sheet lays out inside the screen MINUS a strip at the top, so
        // there is always some scrim left to tap. The web's `min-h-[570px]`
        // has no such floor: measured on a 320x470 screen it covers the
        // viewport completely and the tap-outside dismissal has nowhere to
        // land. `heightIn` coerces its minimum down to the space available, so
        // the 570 is a wish rather than a promise.
        Box(modifier = Modifier.fillMaxSize().padding(top = SCRIM_STRIP)) {
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .offset { IntOffset(0, offset.roundToInt()) }
                .fillMaxWidth()
                .then(if (minHeight > 0.dp) Modifier.heightIn(min = minHeight) else Modifier)
                .clip(RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp))
                .background(BookweenPalette.surface)
                .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(36.dp)
                    .draggable(
                        orientation = Orientation.Vertical,
                        state = rememberDraggableState { delta ->
                            offset = (offset + delta).coerceAtLeast(0f)
                        },
                        onDragStopped = {
                            if (offset >= thresholdPx) onDismiss() else offset = 0f
                        },
                    ),
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .size(width = 40.dp, height = 4.dp)
                        .clip(RoundedCornerShape(percent = 50))
                        .background(BookweenPalette.borderStrong),
                )
            }
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    // The web's sheet cannot overflow — it is 570px of viewport
                    // with the actions pinned. A phone is not always that tall,
                    // and a sheet whose buttons are below the fold is a sheet
                    // with no way out, so the content scrolls. That is the
                    // platform mechanic adapting; nothing about the sheet
                    // changes on a screen where it all fits.
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 28.dp)
                    .padding(bottom = 34.dp)
                    .navigationBarsPadding(),
            ) { content() }
        }
        }
    }
}

private val DISMISS_THRESHOLD = 96.dp

/** What is always left of the scrim, however tall the sheet wants to be. */
private val SCRIM_STRIP = 56.dp
