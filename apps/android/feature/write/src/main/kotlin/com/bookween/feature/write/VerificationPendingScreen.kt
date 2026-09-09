package com.bookween.feature.write

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.SiteTime
import com.bookween.tokens.BookweenPalette

/**
 * "Verification Pending" — the one screen that tells a waiting applicant
 * their application was received.
 *
 * Without it, branch three of the gate has nowhere to go and a pending
 * applicant is shown the apply sheet again, which is the exact regression the
 * hook's comment was written to prevent.
 *
 * One deliberate difference from the site: the body says the category's NAME,
 * not its slug. The web component's own type calls the field `category` and
 * interpolates the raw value, while the route beside it returns `categoryName`
 * with a comment saying it exists so a client never renders a raw slug. The
 * route is right and the component is a bug; this takes the route's word.
 */
@Composable
fun VerificationPendingScreen(
    categoryName: String,
    submittedAt: String?,
    modifier: Modifier = Modifier,
    onGoBack: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .systemBarsPadding()
            .padding(horizontal = 16.dp)
            .semantics { contentDescription = "Verification pending" }
            .testTag(WriteTags.PENDING),
        verticalArrangement = Arrangement.Center,
    ) {
        ClockGlyph(36.dp, BookweenPalette.gold)

        BookweenLabel(
            "Verification Pending",
            20,
            BookweenPalette.text,
            FontWeight.W700,
            modifier = Modifier.padding(top = 20.dp),
        )

        BookweenLabel(
            "Your $categoryName verification request is currently under review. " +
                "You'll be able to write and publish articles once your account is verified.",
            14,
            BookweenPalette.textMuted,
            lineHeight = 21,
            modifier = Modifier.padding(top = 10.dp),
        )

        Column(
            modifier = Modifier
                .padding(top = 24.dp)
                .fillMaxWidth()
                .clip(RoundedCornerShape(BookweenForms.CardRadius))
                .background(BookweenPalette.card)
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                ClockGlyph(16.dp, BookweenPalette.textMuted)
                BookweenLabel(
                    // The date the application row actually carries. An
                    // application with no date says "Submitted" and stops,
                    // rather than inventing today.
                    listOfNotNull(
                        "Submitted",
                        SiteTime.shortDate(SiteTime.parse(submittedAt)).takeIf { it.isNotEmpty() },
                    ).joinToString(" "),
                    13,
                    BookweenPalette.text,
                    FontWeight.W600,
                    modifier = Modifier.padding(start = 8.dp),
                )
            }
            BookweenLabel(
                "Estimated review time: 3-5 business days",
                12,
                BookweenPalette.textMuted,
                FontWeight.W500,
                modifier = Modifier.padding(start = 28.dp),
            )
        }

        PrimaryButton(
            label = "Go Back",
            onClick = onGoBack,
            modifier = Modifier.padding(top = 24.dp),
            tag = WriteTags.PENDING_BACK,
        )
    }
}

/**
 * A clock, drawn rather than shipped.
 *
 * The site uses its own ClockIcon; the app's icon set does not have one and
 * Material's extended set is a megabyte of drawables to borrow a circle and
 * two hands.
 */
@Composable
internal fun ClockGlyph(size: Dp, colour: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier.size(size)) {
        val stroke = this.size.minDimension / 12f
        val radius = (this.size.minDimension - stroke) / 2f
        val centre = Offset(this.size.width / 2f, this.size.height / 2f)
        drawCircle(color = colour, radius = radius, center = centre, style = Stroke(width = stroke))
        // Twelve and four: the hands every clock icon draws.
        drawLine(colour, centre, Offset(centre.x, centre.y - radius * 0.55f), stroke)
        drawLine(colour, centre, Offset(centre.x + radius * 0.45f, centre.y), stroke)
    }
}
