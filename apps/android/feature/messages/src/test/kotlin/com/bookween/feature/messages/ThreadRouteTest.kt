package com.bookween.feature.messages

import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.bookween.core.network.ConversationsResult
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * The thread, wired to a source.
 *
 * The founder reported on 2026-09-10 that "View profile" went nowhere. The
 * screen's own test presses the row; this one presses it through the ROUTE,
 * which is where the conversation summary is fetched and the code is taken
 * out of the profile href — the two steps between a press and a screen.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ThreadRouteTest {

    @get:Rule val compose = createComposeRule()

    @Test
    fun `the header opens the person, which is where a thumb goes first`() {
        val source = FakeMessageSource(
            conversations = ConversationsResult.Found(
                listOf(conversation(id = "c1", profileHref = "/id/imtiaz07")),
            ),
        )
        var opened: String? = null
        compose.setContent {
            ThreadRoute(
                conversationId = "c1",
                source = source,
                identity = null,
                onProfile = { opened = it },
            )
        }
        compose.onNodeWithTag(MessageTags.THREAD_PROFILE).performClick()
        assertEquals("imtiaz07", opened, "the header reached nothing")
    }

    @Test
    fun `a conversation with no profile leaves the header inert`() {
        val source = FakeMessageSource(
            conversations = ConversationsResult.Found(
                listOf(conversation(id = "c1", profileHref = null)),
            ),
        )
        compose.setContent {
            ThreadRoute(conversationId = "c1", source = source, identity = null)
        }
        // Not a tap that goes nowhere: there is nothing to tap, exactly as the
        // kebab's row is drawn "Unavailable" rather than left pressable.
        assertTrue(
            compose.onAllNodesWithTag(MessageTags.THREAD_PROFILE).fetchSemanticsNodes().isEmpty(),
        )
    }

    @Test
    fun `View profile hands the caller the code from the href`() {
        val source = FakeMessageSource(
            conversations = ConversationsResult.Found(
                listOf(conversation(id = "c1", profileHref = "/id/imtiaz07")),
            ),
        )
        var opened: String? = null
        compose.setContent {
            ThreadRoute(
                conversationId = "c1",
                source = source,
                identity = null,
                onProfile = { opened = it },
            )
        }
        compose.onNodeWithContentDescription("Conversation actions").performClick()
        compose.onNodeWithTag(MessageTags.ACTIONS_PROFILE).performScrollTo().performClick()
        assertEquals("imtiaz07", opened, "View profile reached nothing through the route")
    }
}
