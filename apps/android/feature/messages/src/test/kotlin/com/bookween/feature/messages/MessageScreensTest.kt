package com.bookween.feature.messages

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.bookween.core.model.DeviceKey
import com.bookween.core.model.EcMessageIdentity
import com.bookween.core.network.ConversationKeyring
import com.bookween.core.network.OpenedMessage
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import java.time.Instant
import kotlin.test.assertEquals
import kotlin.test.assertTrue

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class MessageScreensTest {

    @get:Rule val compose = createComposeRule()

    private val now = Instant.parse("2026-09-09T12:00:00Z")
    private val phone = EcMessageIdentity.generate("phone")
    private val peer = EcMessageIdentity.generate("peer")

    private fun readyRing() = ConversationKeyring(
        phone,
        keysOf(listOf(DeviceKey(peer.deviceId, peer.publicKeyJwk))),
    )

    // ---- Chats ------------------------------------------------------------

    @Test
    fun `an empty inbox says which emptiness it is`() {
        compose.setContent { ChatsScreen(conversations = emptyList(), now = now) }
        compose.onNodeWithText("Chats").assertIsDisplayed()
        compose.onNodeWithTag(MessageTags.CHATS_EMPTY).assertIsDisplayed()
        compose.onNodeWithText("No conversations yet.").assertIsDisplayed()
    }

    /**
     * `conversation-row.tsx` draws `name · time` on one line. The app pushed
     * the time to the far right edge of the row instead — the founder's report
     * of 2026-09-10, with the two screens side by side.
     */
    @Test
    fun `the time sits beside the name, after a dot`() {
        compose.setContent {
            ChatsScreen(conversations = listOf(conversation("c1")), now = now)
        }

        // The row is one clickable target, so its text merges into the row's
        // semantics — the label is only its own node in the unmerged tree.
        compose.onNodeWithTag(MessageTags.time("c1"), useUnmergedTree = true)
            .assertTextEquals("· 1h")
    }

    @Test
    fun `a conversation nobody has spoken in yet prints no time`() {
        // The site's `time` is "" without a last message, and it still draws
        // the dot. A time invented from the conversation's own age would be a
        // statement about a message that does not exist.
        compose.setContent {
            ChatsScreen(conversations = listOf(conversation("c1", lastMessageAt = null)), now = now)
        }

        compose.onNodeWithTag(MessageTags.time("c1"), useUnmergedTree = true)
            .assertTextEquals("· ")
    }

    @Test
    fun `the requests tab counts every request, not the unread ones`() {
        compose.setContent {
            ChatsScreen(
                conversations = listOf(
                    conversation("c1", isRequest = true, unread = true),
                    conversation("c2", isRequest = true, unread = false),
                    conversation("c3"),
                ),
                now = now,
            )
        }
        compose.onNodeWithText("Requests (2)").assertIsDisplayed()
    }

    @Test
    fun `an encrypted preview this device has not opened keeps the site's placeholder`() {
        // The server writes `preview: ""` because it cannot read the message.
        // A list that did nothing about that is a column of blank rows.
        compose.setContent {
            ChatsScreen(
                conversations = listOf(conversation("c1", previewEncrypted = true, preview = "")),
                now = now,
            )
        }
        compose.onNodeWithText("Encrypted message").assertIsDisplayed()
    }

    @Test
    fun `a decrypted preview replaces it, and a sender's own message says You`() {
        compose.setContent {
            ChatsScreen(
                conversations = listOf(
                    conversation("c1", previewEncrypted = true, lastMessageFromMe = true),
                ),
                previews = mapOf("c1" to "নদীর ধারে দেখা হবে"),
                now = now,
            )
        }
        compose.onNodeWithText("You: নদীর ধারে দেখা হবে").assertIsDisplayed()
        assertTrue(compose.onAllNodesWithText("Encrypted message").fetchSemanticsNodes().isEmpty())
    }

    @Test
    fun `the unread tab shows only what is unread`() {
        compose.setContent {
            ChatsScreen(
                conversations = listOf(
                    conversation("c1", name = "Read one"),
                    conversation("c2", name = "Unread one", unread = true),
                ),
                tab = ChatsTab.UNREAD,
                now = now,
            )
        }
        compose.onNodeWithText("Unread one").assertIsDisplayed()
        assertTrue(compose.onAllNodesWithText("Read one").fetchSemanticsNodes().isEmpty())
    }

    // ---- the composer, and the rule ---------------------------------------

    private fun thread(
        encryption: EncryptionState,
        items: List<ThreadItem> = emptyList(),
        draft: String = "hello",
    ) {
        compose.setContent {
            ThreadScreen(
                conversation = conversation(),
                items = items,
                encryption = encryption,
                now = now,
                draft = draft,
            )
        }
    }

    @Test
    fun `a ready thread can be written in`() {
        thread(EncryptionState.Ready(readyRing()))
        compose.onNodeWithTag(MessageTags.COMPOSER).assertIsDisplayed()
        compose.onNodeWithTag(MessageTags.COMPOSER_SEND).assertIsEnabled()
    }

    @Test
    fun `there is no composer at all until the key is ready`() {
        // The founder's rule, drawn: not a disabled input a reader can type
        // into and wonder about, but the reason where the input would be.
        // One composition, the state swapped under it — a second setContent
        // is not allowed in a test and would hide a state that only fails on
        // a fresh mount.
        var state by mutableStateOf<EncryptionState>(EncryptionState.Loading)
        compose.setContent {
            ThreadScreen(
                conversation = conversation(),
                items = emptyList(),
                encryption = state,
                now = now,
                draft = "hello",
            )
        }
        for (next in listOf(
            EncryptionState.Loading,
            EncryptionState.Waiting,
            EncryptionState.NoKeyOnThisDevice,
            EncryptionState.NotFound,
            EncryptionState.Unreachable("no route"),
        )) {
            compose.runOnIdle { state = next }
            compose.waitForIdle()
            compose.onNodeWithTag(MessageTags.COMPOSER_BLOCKED).assertIsDisplayed()
            assertTrue(
                compose.onAllNodesWithTag(MessageTags.COMPOSER_SEND).fetchSemanticsNodes().isEmpty(),
                "$next offered a send button",
            )
        }
        // And the one state that may.
        compose.runOnIdle { state = EncryptionState.Ready(readyRing()) }
        compose.waitForIdle()
        compose.onNodeWithTag(MessageTags.COMPOSER_SEND).assertIsDisplayed()
    }

    @Test
    fun `waiting says you can write once they open Bookween, not that it went unencrypted`() {
        thread(EncryptionState.Waiting)
        compose.onNodeWithText("You can write to them once they open Bookween.")
            .assertIsDisplayed()
    }

    @Test
    fun `an empty draft cannot be sent even when everything is ready`() {
        thread(EncryptionState.Ready(readyRing()), draft = "   ")
        compose.onNodeWithTag(MessageTags.COMPOSER_SEND).assertIsNotEnabled()
    }

    // ---- the four bubble states -------------------------------------------

    @Test
    fun `an opened message shows its text`() {
        thread(
            EncryptionState.Ready(readyRing()),
            items = listOf(ThreadItem(chatMessage(), OpenedMessage.Text("নদীর ধারে দেখা হবে"))),
        )
        compose.onNodeWithText("নদীর ধারে দেখা হবে").assertIsDisplayed()
    }

    @Test
    fun `the two failures are different sentences, and the notice is not an error`() {
        // Telling a reader "can't be opened" when the truth is "sent before
        // this device" says their history is gone when it is not.
        thread(
            EncryptionState.Ready(readyRing()),
            items = listOf(
                ThreadItem(chatMessage("m1"), OpenedMessage.BeforeThisDevice),
                ThreadItem(chatMessage("m2"), OpenedMessage.Unopenable),
            ),
        )
        compose.onNodeWithText("Sent before this device was authorized")
            .performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("This message can’t be opened on this device")
            .performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(MessageTags.THREAD_NOTICE).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Bookween is built to protect your privacy.")
            .performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the privacy notice appears only when something was sent before this device`() {
        thread(
            EncryptionState.Ready(readyRing()),
            items = listOf(ThreadItem(chatMessage(), OpenedMessage.Text("hello"))),
        )
        assertTrue(compose.onAllNodesWithTag(MessageTags.THREAD_NOTICE).fetchSemanticsNodes().isEmpty())
    }

    @Test
    fun `a message from before encryption existed is simply readable`() {
        thread(
            EncryptionState.Ready(readyRing()),
            items = listOf(ThreadItem(chatMessage(), OpenedMessage.Plaintext("written in 2026"))),
        )
        compose.onNodeWithText("written in 2026").assertIsDisplayed()
    }

    @Test
    fun `an empty thread invites a first message`() {
        thread(EncryptionState.Ready(readyRing()))
        compose.onNodeWithText("No messages yet — say something.").assertIsDisplayed()
    }

    @Test
    fun `a request has no kebab, because there is nothing to mute yet`() {
        compose.setContent {
            ThreadScreen(
                conversation = conversation(isRequest = true),
                items = emptyList(),
                encryption = EncryptionState.Ready(readyRing()),
                now = now,
            )
        }
        assertTrue(compose.onAllNodesWithTag(MessageTags.THREAD_KEBAB).fetchSemanticsNodes().isEmpty())
    }

    @Test
    fun `presence is a word, not a guess`() {
        compose.setContent {
            ThreadScreen(
                conversation = conversation(online = true),
                items = emptyList(),
                encryption = EncryptionState.Loading,
                now = now,
            )
        }
        compose.onNodeWithText("Active now").assertIsDisplayed()
    }

    // ---- the request panel ------------------------------------------------

    @Test
    fun `a request shows the DECRYPTED first message, not its base64`() {
        // The site prints message.text raw, which for an encrypted first
        // contact is a screenful of base64 — a reader asked to accept or
        // delete something they cannot read.
        compose.setContent {
            MessageRequestPanel(
                conversation = conversation(name = "আরিয়ান খান", isRequest = true),
                items = listOf(
                    ThreadItem(
                        chatMessage(text = "gAAAAB...", encrypted = true),
                        OpenedMessage.Text("আপনার লেখাটা দারুণ লাগল"),
                    ),
                ),
            )
        }
        compose.onNodeWithText("This person is not in your connections.").assertIsDisplayed()
        compose.onNodeWithText("আপনার লেখাটা দারুণ লাগল").assertIsDisplayed()
        assertTrue(compose.onAllNodesWithText("gAAAAB...").fetchSemanticsNodes().isEmpty())
        compose.onNodeWithText(
            "Accepting lets আরিয়ান continue messaging you. Deleting removes the request and " +
                "the message — they are not told either way.",
        ).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `an empty request says so`() {
        compose.setContent {
            MessageRequestPanel(conversation = conversation(isRequest = true), items = emptyList())
        }
        compose.onNodeWithText("No message yet.").assertIsDisplayed()
    }

    // ---- the actions sheet ------------------------------------------------

    @Test
    fun `the sheet offers what the site offers, and names the person`() {
        compose.setContent {
            ConversationActionsSheet(conversation = conversation(name = "আরিয়ান খান"))
        }
        compose.onNodeWithText("Conversation").assertIsDisplayed()
        compose.onNodeWithText("Mute notifications").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Off").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Block আরিয়ান").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Delete conversation").performScrollTo().assertIsDisplayed()
        compose.onNodeWithContentDescription("Close conversation actions").assertIsDisplayed()
    }

    @Test
    fun `View profile actually reaches the caller`() {
        // The founder reported on 2026-09-10 that this row went nowhere. No
        // test had ever pressed it: the one below asserts the DISABLED case
        // and nothing asserted the working one.
        var pressed = 0
        compose.setContent {
            ConversationActionsSheet(
                conversation = conversation(profileHref = "/id/ariyan70"),
                onProfile = { pressed++ },
            )
        }
        compose.onNodeWithTag(MessageTags.ACTIONS_PROFILE).performScrollTo().performClick()
        assertEquals(1, pressed, "View profile reached nothing")
    }

    @Test
    fun `a profile with no code is drawn as unavailable rather than opening a 404`() {
        compose.setContent {
            ConversationActionsSheet(conversation = conversation(profileHref = null))
        }
        compose.onNodeWithText("Unavailable").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `blocking asks first, and says what it destroys`() {
        compose.setContent {
            ConversationActionsSheet(
                conversation = conversation(name = "আরিয়ান খান"),
                confirm = ConfirmAction.BLOCK,
            )
        }
        compose.onNodeWithText(
            "Block আরিয়ান? This deletes the conversation and stops all contact between you.",
        ).performScrollTo().assertIsDisplayed()
    }

    // ---- devices ----------------------------------------------------------

    @Test
    fun `the device screen says what authorizing one means and what the cap costs`() {
        compose.setContent {
            DevicesScreen(
                devices = listOf(device("phone", "Bookween Android"), device("laptop", null)),
                thisDeviceId = "phone",
                now = now,
            )
        }
        compose.onNodeWithText("Your devices").assertIsDisplayed()
        compose.onNodeWithText("Bookween Android").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("This device").performScrollTo().assertIsDisplayed()
        // Never invented — a made-up name is worse than none here.
        compose.onNodeWithText("Unnamed device").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(
            "Bookween keeps ten devices. Adding an eleventh retires the one you have used " +
                "least recently, and messages already sent to it stop opening there.",
        ).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `this device cannot be removed from under itself`() {
        compose.setContent {
            DevicesScreen(devices = listOf(device("phone", "This one")), thisDeviceId = "phone", now = now)
        }
        assertTrue(compose.onAllNodesWithText("Remove device").fetchSemanticsNodes().isEmpty())
    }
}
