package com.bookween.feature.reader

import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.assertIsDisplayed
import com.bookween.core.model.Inline
import com.bookween.core.model.TiptapDocument
import com.bookween.core.model.TiptapNode
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * Does the reader actually draw?
 *
 * Every other test in this module asserts what the code builds. This one runs a
 * real composition — on the JVM, through Robolectric, with no emulator — and
 * asserts what came out of it. It is the difference between "the AnnotatedString
 * has the right spans" and "the article is on screen".
 */
@RunWith(RobolectricTestRunner::class)
class ArticleReaderRenderTest {

    @get:Rule val compose = createComposeRule()

    @Test
    fun `a Bengali article composes and its text is on screen`() {
        val document = TiptapDocument(
            listOf(
                TiptapNode.Heading(2, listOf(Inline("ভূগোলের পাঠ"))),
                TiptapNode.Paragraph(listOf(Inline("পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।"))),
                TiptapNode.HorizontalRule,
            ),
        )
        compose.setContent { ArticleReader(document) }
        compose.onNodeWithText("ভূগোলের পাঠ").assertIsDisplayed()
        compose.onNodeWithText("পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।").assertIsDisplayed()
    }

    @Test
    fun `an empty document composes without crashing`() {
        compose.setContent { ArticleReader(TiptapDocument.EMPTY) }
        compose.waitForIdle()
    }
}
