package com.bookween.feature.reader

import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.height
import androidx.compose.ui.unit.dp
import com.bookween.core.model.Inline
import com.bookween.core.model.TiptapDocument
import com.bookween.core.model.TiptapNode
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.math.abs
import kotlin.test.assertTrue

/**
 * The founder's decision: text is in `.sp` and accessibility font scaling is
 * supported, with fidelity to the web holding at the DEFAULT scale.
 *
 * `.sp` alone does not deliver that. Text grows with the reader's setting while
 * anything sized in `.dp` beside it does not, so the failure is never "the text
 * did not grow" — it is a rule that no longer reaches the bottom of the quote it
 * marks, a caption clipped out of its box, a card that stops containing its own
 * contents. Those are what these check.
 *
 * A reader who has turned the system font up is not an edge case for a reading
 * app. They are the reason the setting exists.
 */
@RunWith(RobolectricTestRunner::class)
// NATIVE, and this annotation is the whole test.
//
// In Robolectric's default graphics mode text is not really measured: a
// BasicText at 18.sp came back 35dp tall at fontScale 1, 2 AND 3. Every
// assertion below passed under it — because nothing scaled, not because the
// layout was right. A test that cannot fail is worse than no test, so the
// probe that found this is the reason this line exists.
//
// With NATIVE the same text measures 24 / 32 / 93 / 414dp at 1x / 1.5x / 2x /
// 3x. It costs about twice the wall clock of the default mode, which is why it
// is on this class and not on the whole module.
@org.robolectric.annotation.GraphicsMode(org.robolectric.annotation.GraphicsMode.Mode.NATIVE)
class ArticleReaderScaleTest {

    @get:Rule val compose = createComposeRule()

    private val quote = TiptapDocument(
        listOf(
            TiptapNode.Blockquote(
                listOf(
                    TiptapNode.Paragraph(
                        listOf(
                            Inline(
                                "পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী, আর তার তীরে যে জনপদ গড়ে উঠেছে " +
                                    "তার গল্প কয়েকশো বছরের পুরোনো।",
                            ),
                        ),
                    ),
                ),
            ),
        ),
    )

    private fun setContentAtScale(scale: Float, document: TiptapDocument) {
        compose.setContent {
            // Density is what carries fontScale in Compose, so overriding it is
            // the honest way to reproduce a reader who has moved the system
            // slider — it is the same value the platform would supply.
            val base = LocalDensity.current
            CompositionLocalProvider(
                LocalDensity provides Density(density = base.density, fontScale = scale),
            ) {
                Box { ArticleReader(document) }
            }
        }
    }

    @Test
    fun `the quote rule reaches the bottom of the quote at the default scale`() {
        setContentAtScale(1f, quote)
        assertRuleCoversQuote(tolerance = 1.0)
    }

    @Test
    fun `the quote rule still reaches the bottom when the reader doubles the font`() {
        // The one that matters. At 2x the text is roughly twice as tall; a rule
        // sized in fixed dp stays where it was and the quote runs on past it.
        setContentAtScale(2f, quote)
        assertRuleCoversQuote(tolerance = 1.0)
    }

    private fun assertRuleCoversQuote(tolerance: Double) {
        val rule = compose.onNodeWithTag(ReaderTags.QUOTE_RULE).getUnclippedBoundsInRoot()
        val body = compose.onNodeWithTag(ReaderTags.QUOTE_BODY).getUnclippedBoundsInRoot()
        val ruleHeight = rule.height.value.toDouble()
        val bodyHeight = body.height.value.toDouble()
        assertTrue(
            abs(ruleHeight - bodyHeight) <= tolerance,
            "the accent rule is ${ruleHeight}dp tall but the quote it marks is ${bodyHeight}dp — " +
                "a quote whose rule stops short reads as a rendering fault",
        )
    }

    @Test
    fun `an article still composes and shows its text at 2x`() {
        val document = TiptapDocument(
            listOf(
                TiptapNode.Heading(2, listOf(Inline("ভূগোলের পাঠ"))),
                TiptapNode.Paragraph(listOf(Inline("পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।"))),
            ),
        )
        setContentAtScale(2f, document)
        compose.onNodeWithText("ভূগোলের পাঠ").assertIsDisplayed()
        compose.onNodeWithText("পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।").assertIsDisplayed()
    }

    @Test
    fun `text really does grow with the reader's setting`() {
        // The control. Without it, "the rule covers the quote" could pass
        // simply because nothing scaled at all — a reader whose setting was
        // ignored entirely would satisfy every other assertion here.
        //
        // Both scales are drawn in ONE composition: Compose refuses a second
        // setContent in the same test, and rendering them side by side is a
        // fairer comparison anyway — same width, same everything but the scale.
        compose.setContent {
            val base = LocalDensity.current
            androidx.compose.foundation.layout.Column {
                for ((scale, tag) in listOf(1f to "at-1x", 2f to "at-2x")) {
                    CompositionLocalProvider(
                        LocalDensity provides Density(density = base.density, fontScale = scale),
                    ) {
                        Box(androidx.compose.ui.Modifier.testTag(tag)) { ArticleReader(quote) }
                    }
                }
            }
        }
        // Measured on the QUOTE, not on the two wrappers. The reader scrolls,
        // so its own height is the viewport's and barely moves with the font —
        // the first version of this compared the wrappers and read 126 -> 143,
        // which says nothing about the text.
        val bodies = compose.onAllNodesWithTag(ReaderTags.QUOTE_BODY)
        val atOne = bodies[0].getUnclippedBoundsInRoot().height.value
        val atTwo = bodies[1].getUnclippedBoundsInRoot().height.value
        assertTrue(atTwo > atOne * 1.4f, "doubling the font scale barely moved the text: $atOne -> $atTwo")
    }
}
