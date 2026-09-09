package com.bookween.feature.reader

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.unit.height
import androidx.compose.ui.unit.width
import com.bookween.core.model.Inline
import com.bookween.core.model.TiptapDocument
import com.bookween.core.model.TiptapNode
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Test NAMES here are ASCII, deliberately, while the text they assert on is
 * Bengali.
 *
 * Kotlin turns a backtick test name into a class file NAME, and the JVM encodes
 * paths with `sun.jnu.encoding` — derived from the machine's locale at startup
 * and not settable with -D. A container with LANG unset gets ANSI_X3.4-1968,
 * and an em dash in a test name kills the compile:
 *
 *   java.nio.file.InvalidPathException: Malformed input or input contains
 *   unmappable characters: .../ArticleScreenTest$an article with a cover
 *   composes — the image loader must not crash the screen$1.class
 *
 * A test name is not worth making the build depend on the invoking shell's
 * locale. Bengali belongs in the assertions, where it is the thing under test.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ArticleScreenTest {

    @get:Rule val compose = createComposeRule()

    private val article = Article(
        title = "বাংলার নদী: একটি ভূগোলের গল্প",
        authorName = "Ariyan Khan",
        publishedAt = "8 Sept 2026",
        readMinutes = 7,
        viewCount = 1200,
        content = TiptapDocument(
            listOf(TiptapNode.Paragraph(listOf(Inline("পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।")))),
        ),
    )

    @Test
    fun `the screen shows the title, the writer and the body`() {
        compose.setContent { ArticleScreen(article) }
        compose.onNodeWithText("বাংলার নদী: একটি ভূগোলের গল্প").assertIsDisplayed()
        compose.onNodeWithText("Ariyan Khan").assertIsDisplayed()
        compose.onNodeWithText("পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।").assertIsDisplayed()
    }

    @Test
    fun `the meta line reads the way the site orders it`() {
        // Two nodes now, not one string: the eye belongs to the view count and
        // to nothing else, so the count is its own text with the icon beside
        // it and the date and reading time follow. Joining them into one
        // sentence is what left the app with a bare "1.2K" where the site
        // draws an eye and 1.2K.
        compose.setContent { ArticleScreen(article) }
        compose.onNodeWithText("1.2K").assertIsDisplayed()
        compose.onNodeWithText("8 Sept 2026 · 7 min read").assertIsDisplayed()
    }

    @Test
    fun `the back and share targets are at least 48dp, which is Android's minimum`() {
        // The divergence list's first row, asserted rather than asserted-in-a-
        // comment: the web draws these controls at 32px and grows the HIT AREA
        // to 44 on phones. Android's minimum is 48dp, and this is the app, so
        // it is 48 here.
        compose.setContent { ArticleScreen(article) }
        for (tag in listOf(ReaderTags.BACK, ReaderTags.SHARE)) {
            val bounds = compose.onNodeWithTag(tag).getUnclippedBoundsInRoot()
            assertTrue(
                bounds.width.value >= 48f && bounds.height.value >= 48f,
                "$tag is ${bounds.width.value}x${bounds.height.value}dp, under Android's 48dp minimum",
            )
        }
    }

    @Test
    fun `back and share are announced, not just drawn`() {
        // An icon with no contentDescription is invisible to Talkback. Both of
        // these are the only way out of an article.
        compose.setContent { ArticleScreen(article) }
        compose.onNodeWithContentDescription("Back").assertIsDisplayed()
        compose.onNodeWithContentDescription("Share").assertIsDisplayed()
    }

    @Test
    fun `back and share actually call back`() {
        var backs = 0
        var shares = 0
        compose.setContent { ArticleScreen(article, onBack = { backs += 1 }, onShare = { shares += 1 }) }
        compose.onNodeWithTag(ReaderTags.BACK).performClick()
        compose.onNodeWithTag(ReaderTags.SHARE).performClick()
        assertEquals(1, backs)
        assertEquals(1, shares)
    }

    @Test
    fun `an article with a cover composes, and the image loader does not crash the screen`() {
        // Coil cannot fetch anything here, which is the point: a reader on a
        // dead connection still gets the article.
        compose.setContent {
            ArticleScreen(article.copy(coverImageUrl = "https://media.bookween.com/x.webp", coverImageCredit = "A photographer"))
        }
        compose.onNodeWithText("বাংলার নদী: একটি ভূগোলের গল্প").assertIsDisplayed()
        // The credit sits below a 16:9 cover, so it is off-screen on a phone
        // until scrolled to — assertIsDisplayed alone fails on geometry rather
        // than on anything being wrong.
        compose.onNodeWithText("Image: A photographer").performScrollTo().assertIsDisplayed()
    }
}
