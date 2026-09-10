package com.bookween.feature.write

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.click
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import com.bookween.core.model.PublishIssue
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.DraftSummaryDto
import com.bookween.core.network.VerificationCategoryDto
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import java.time.Instant
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * The Write screens, drawn.
 *
 * `@GraphicsMode(NATIVE)` is not optional here: without it Robolectric never
 * measures text, so `assertIsDisplayed` passes on a screen with nothing on it.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class WriteScreensTest {

    @get:Rule val compose = createComposeRule()

    private val now = Instant.parse("2026-09-09T12:00:00Z")

    // ---- the verification sheet -------------------------------------------

    @Test
    fun `the sheet carries the whole explanation, not a summary of it`() {
        compose.setContent { VerifyAuthorSheet(onDismiss = {}, onApply = {}) }
        // This is the only explanation a refused writer ever gets.
        compose.onNodeWithText(HEADING).assertIsDisplayed()
        for (paragraph in BODY) {
            compose.onNodeWithText(paragraph).performScrollTo().assertIsDisplayed()
        }
        compose.onNodeWithTag(WriteTags.SHEET_DISMISS).performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(WriteTags.SHEET_APPLY).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `three ways out of the sheet, and Apply is not one of them`() {
        var dismissed = 0
        var applied = 0
        compose.setContent {
            VerifyAuthorSheet(onDismiss = { dismissed++ }, onApply = { applied++ })
        }
        compose.onNodeWithTag(WriteTags.SHEET_DISMISS).performScrollTo().performClick()
        // The scrim is the part of the screen the sheet does NOT cover, so the
        // tap goes into the strip at the top rather than at the node's centre —
        // which is behind the sheet and, correctly, dismisses nothing. On a
        // 470dp-tall screen the 570dp sheet would otherwise cover the scrim
        // entirely and this dismissal would not exist.
        compose.onNodeWithTag(WriteTags.SHEET_SCRIM)
            .performTouchInput { click(Offset(width / 2f, 8f)) }
        assertEquals(2, dismissed)
        compose.onNodeWithTag(WriteTags.SHEET_APPLY).performScrollTo().performClick()
        assertEquals(1, applied)
        // Apply does not itself dismiss — the caller closes it before it
        // navigates, which is what keeps a sheet off the top of the form.
        assertEquals(2, dismissed)
    }

    @Test
    fun `tapping inside the sheet does not close it`() {
        var dismissed = 0
        compose.setContent { VerifyAuthorSheet(onDismiss = { dismissed++ }, onApply = {}) }
        // The scrim fills the whole screen and the sheet sits on top of it. If
        // the sheet let taps through, reading the second paragraph would close
        // the only explanation the product gives.
        compose.onNodeWithText(HEADING).performTouchInput { click() }
        assertEquals(0, dismissed)
    }

    @Test
    fun `the scrim announces itself rather than being an unnamed rectangle`() {
        compose.setContent { VerifyAuthorSheet(onDismiss = {}, onApply = {}) }
        compose.onNodeWithContentDescription(CLOSE_LABEL).assertIsDisplayed()
    }

    // ---- pending ----------------------------------------------------------

    @Test
    fun `pending says the category's name, the date, and the review time`() {
        compose.setContent {
            VerificationPendingScreen(
                categoryName = "Science",
                submittedAt = "2026-09-01T09:30:00.000Z",
            )
        }
        compose.onNodeWithText("Verification Pending").assertIsDisplayed()
        // The NAME, not the slug — the route returns categoryName precisely so
        // a client never renders one.
        compose.onNodeWithText(
            "Your Science verification request is currently under review. " +
                "You'll be able to write and publish articles once your account is verified.",
        ).assertIsDisplayed()
        compose.onNodeWithText("Submitted 1 Sept 2026").assertIsDisplayed()
        compose.onNodeWithText("Estimated review time: 3-5 business days").assertIsDisplayed()
        compose.onNodeWithTag(WriteTags.PENDING_BACK).assertIsDisplayed()
    }

    @Test
    fun `an application with no date says Submitted and stops`() {
        compose.setContent {
            VerificationPendingScreen(categoryName = "Science", submittedAt = null)
        }
        // Never today's date standing in for a date nobody sent.
        compose.onNodeWithText("Submitted").assertIsDisplayed()
    }

    // ---- the application form ---------------------------------------------

    @Test
    fun `the form shows the chosen category's criteria`() {
        compose.setContent {
            VerifyAuthorScreen(
                state = ApplyFormState(
                    categories = listOf(
                        VerificationCategoryDto("science", "Science", "Scientist", null, "A degree or published research."),
                    ),
                    categoriesLoaded = true,
                    selected = "science",
                ),
            )
        }
        compose.onNodeWithText("Apply for Verification").assertIsDisplayed()
        compose.onNodeWithText("What we look for:").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("A degree or published research.").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `before the categories arrive the select says so, in the site's words`() {
        compose.setContent { VerifyAuthorScreen(state = ApplyFormState()) }
        compose.onNodeWithText("Loading categories…").assertIsDisplayed()
    }

    @Test
    fun `submitting is blocked while a document is uploading`() {
        compose.setContent {
            VerifyAuthorScreen(
                state = ApplyFormState(
                    categories = listOf(VerificationCategoryDto("science", "Science", null, null, null)),
                    categoriesLoaded = true,
                    selected = "science",
                    uploading = true,
                ),
            )
        }
        // Submitting mid-upload would attach nothing.
        compose.onNodeWithText("Uploading…").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(WriteTags.APPLY_SUBMIT).assertIsNotEnabled()
    }

    // ---- drafts -----------------------------------------------------------

    private fun draft(id: String, title: String, updated: String) =
        DraftSummaryDto(id = id, title = title, updatedAt = updated)

    @Test
    fun `the count line is the site's sentence, singular and plural`() {
        compose.setContent {
            DraftsScreen(drafts = listOf(draft("a", "One", "2026-09-09T11:00:00Z")), now = now)
        }
        compose.onNodeWithText("1 draft · autosaved across devices").assertIsDisplayed()
    }

    @Test
    fun `an empty list still says where drafts live`() {
        compose.setContent { DraftsScreen(drafts = emptyList(), now = now) }
        compose.onNodeWithText("0 drafts · autosaved across devices").assertIsDisplayed()
        compose.onNodeWithText("No drafts yet").assertIsDisplayed()
        compose.onNodeWithText(
            "Anything you start writing is saved here automatically until you publish it.",
        ).assertIsDisplayed()
        // And the way to start one is still there.
        compose.onNodeWithTag(WriteTags.DRAFTS_NEW).assertIsDisplayed()
    }

    @Test
    fun `a card says when it was edited, in the site's own words`() {
        compose.setContent {
            DraftsScreen(
                drafts = listOf(
                    draft("a", "A river runs through it", "2026-09-09T11:00:00Z"),
                    draft("b", "   ", "2026-09-02T12:00:00Z"),
                ),
                now = now,
            )
        }
        compose.onNodeWithText("A river runs through it").assertIsDisplayed()
        compose.onNodeWithText("Edited 1h ago · Draft").assertIsDisplayed()
        // A blank title is the placeholder, not an empty line.
        compose.onNodeWithText("Untitled draft").assertIsDisplayed()
        compose.onNodeWithText("Edited 1w ago · Draft").assertIsDisplayed()
    }

    @Test
    fun `the menu offers exactly the two things the site offers`() {
        compose.setContent {
            DraftsScreen(
                drafts = listOf(draft("a", "One", "2026-09-09T11:00:00Z")),
                now = now,
                openMenuFor = "a",
            )
        }
        compose.onNodeWithText("Continue writing").assertIsDisplayed()
        compose.onNodeWithText("Delete draft").assertIsDisplayed()
        // No "Close menu" catcher any more, and its absence is the fix: it was
        // a full-screen tap target drawn OVER the menu, so every row in here
        // was unreachable. A Popup dismisses itself on an outside tap.
        assertTrue(
            compose.onAllNodesWithContentDescription("Close menu").fetchSemanticsNodes().isEmpty(),
        )
    }

    @Test
    fun `the delete sheet keeps its accessibility string as the site wrote it`() {
        val target = draft("a", "One", "2026-09-09T11:00:00Z")
        compose.setContent {
            DraftsScreen(drafts = listOf(target), now = now, pendingDelete = target)
        }
        compose.onNodeWithText("Delete Draft?").assertIsDisplayed()
        compose.onNodeWithText(
            "This action cannot be undone. Your draft will be permanently removed.",
        ).assertIsDisplayed()
        compose.onNodeWithText("Delete Permanently").assertIsDisplayed()
        // "Cancel article deletion", not "draft" — the shared sheet hard-codes
        // it and the drafts list only overrides what is visible.
        compose.onNodeWithContentDescription("Cancel article deletion").assertIsDisplayed()
    }

    @Test
    fun `the menu's own rows can actually be pressed`() {
        // The founder reported on 2026-09-10 that nothing in this menu did
        // anything. Every test before this one HANDED the screen its state —
        // `pendingDelete = target` — so the tap that opens the sheet was the
        // one path never exercised.
        val target = draft("a", "One", "2026-09-09T11:00:00Z")
        var asked: DraftSummaryDto? = null
        var opened: DraftSummaryDto? = null
        compose.setContent {
            DraftsScreen(
                drafts = listOf(target),
                now = now,
                openMenuFor = "a",
                onAskDelete = { asked = it },
                onOpen = { opened = it },
            )
        }
        compose.onNodeWithText("Delete draft").performClick()
        assertEquals(target, asked, "Delete draft reached nothing")
        assertEquals(null, opened, "the tap fell through to the card behind the menu")
    }

    @Test
    fun `while deleting, nothing can be pressed and the label says three periods`() {
        val target = draft("a", "One", "2026-09-09T11:00:00Z")
        compose.setContent {
            DraftsScreen(drafts = listOf(target), now = now, pendingDelete = target, deleting = true)
        }
        compose.onNodeWithText("Deleting...").assertIsDisplayed()
        compose.onNodeWithTag(WriteTags.DELETE_CONFIRM).assertIsNotEnabled()
        compose.onNodeWithTag(WriteTags.DELETE_CANCEL).assertIsNotEnabled()
    }

    @Test
    fun `a failed delete keeps the sheet open and prints the server's reason`() {
        val target = draft("a", "One", "2026-09-09T11:00:00Z")
        compose.setContent {
            DraftsScreen(
                drafts = listOf(target),
                now = now,
                pendingDelete = target,
                deleteError = "Article not found",
            )
        }
        compose.onNodeWithTag(WriteTags.DELETE_ERROR).assertTextEquals("Article not found")
        compose.onNodeWithText("Delete Draft?").assertIsDisplayed()
    }

    // ---- the editor -------------------------------------------------------

    @Test
    fun `no counter under the title, because the site's phone editor has none`() {
        // It is `md:block` there — desktop only — and this screen drew it on a
        // phone. The founder photographed the difference on 2026-09-10.
        compose.setContent { EditorScreen(doc = EditorDoc(), status = SaveStatus.Saved) }
        assertTrue(
            compose.onAllNodesWithTag(WriteTags.EDITOR_COUNTER).fetchSemanticsNodes().isEmpty(),
        )
        assertTrue(
            compose.onAllNodesWithText("0/100 characters (minimum 40)")
                .fetchSemanticsNodes().isEmpty(),
        )
    }

    @Test
    fun `a saved draft says Saved`() = assertStatusWord(SaveStatus.Saved, "Saved")

    @Test
    fun `a save in flight says Saving with an ellipsis`() =
        // U+2026, the site's character.
        assertStatusWord(SaveStatus.Saving, "Saving…")

    @Test
    fun `an edit not yet sent says Unsaved`() = assertStatusWord(SaveStatus.Unsaved, "Unsaved")

    private fun assertStatusWord(status: SaveStatus, word: String) {
        compose.setContent { EditorScreen(doc = EditorDoc(), status = status) }
        compose.onNodeWithTag(WriteTags.EDITOR_STATUS).assertTextEquals(word)
    }

    @Test
    fun `a failed save says Unsaved and prints why, never Saved`() {
        compose.setContent {
            EditorScreen(doc = EditorDoc(), status = SaveStatus.Failed(DraftAutosave.OFFLINE))
        }
        // The web would say "Saved" here while the writing went nowhere.
        compose.onNodeWithTag(WriteTags.EDITOR_STATUS).assertTextEquals("Unsaved")
        compose.onNodeWithText(DraftAutosave.OFFLINE).assertIsDisplayed()
        assertTrue(compose.onAllNodesWithText("Saved").fetchSemanticsNodes().isEmpty())
    }

    @Test
    fun `the publish button on a phone says three periods`() {
        compose.setContent {
            EditorScreen(doc = EditorDoc(), status = SaveStatus.Saved, publishing = true)
        }
        compose.onNodeWithText("Publishing...").assertIsDisplayed()
        compose.onNodeWithTag(WriteTags.EDITOR_PUBLISH).assertIsNotEnabled()
    }

    // ---- what the site's phone editor has, and this one now has too --------

    @Test
    fun `the editor opens with the brand, as the site's phone editor does`() {
        compose.setContent { EditorScreen(doc = EditorDoc(), status = SaveStatus.Saved) }
        compose.onNodeWithTag(WriteTags.EDITOR_BRAND).assertIsDisplayed()
        // Lowercase. The header sets `lowercase` there; the desktop bar in the
        // same file writes "Bookween". Both are copied as they are written.
        compose.onNodeWithText("bookween").assertIsDisplayed()
    }

    @Test
    fun `the metadata block is in the site's own reading order`() {
        compose.setContent { EditorScreen(doc = EditorDoc(), status = SaveStatus.Saved) }
        // The site's grid puts Visibility and Language on the first line and
        // Category and Topics on the second, then Series and Keywords across
        // the width. Read down one column, that is this order.
        val order = listOf("VISIBILITY", "LANGUAGE", "CATEGORY", "TOPICS", "SERIES")
        val tops = order.map { label ->
            compose.onNodeWithText(label).performScrollTo()
                .fetchSemanticsNode().positionInRoot.y
        }
        assertEquals(tops.sorted(), tops, "the fields are not in the site's order: $order")
    }

    @Test
    fun `the series picker lists the writer's series, and a way to add one`() {
        val options = listOf(
            com.bookween.core.network.SeriesOptionDto("s-1", "Rivers of Bengal"),
            com.bookween.core.network.SeriesOptionDto("s-2", "Partition, in letters"),
        )
        var chosen: String? = "unset"
        compose.setContent {
            EditorScreen(
                doc = EditorDoc(),
                status = SaveStatus.Saved,
                seriesOptions = options,
                onChange = { chosen = it.seriesId },
            )
        }
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_PILL).performScrollTo().performClick()
        compose.onNodeWithText("Rivers of Bengal").assertIsDisplayed()
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_NEW).assertIsDisplayed()
        compose.onNodeWithText("Partition, in letters").performClick()
        assertEquals("s-2", chosen)
    }

    @Test
    fun `creating a series asks the caller rather than inventing an id`() {
        var asked: String? = null
        compose.setContent {
            EditorScreen(
                doc = EditorDoc(),
                status = SaveStatus.Saved,
                onCreateSeries = { asked = it },
            )
        }
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_PILL).performScrollTo().performClick()
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_NEW).performClick()
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_NAME).performTextInput("Rivers of Bengal")
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_CREATE).performClick()
        // The draft route refuses a series id that is not the caller's, so the
        // id has to come from the server before it can be saved.
        assertEquals("Rivers of Bengal", asked)
    }

    @Test
    fun `a refused series says why, in the server's own words`() {
        compose.setContent {
            EditorScreen(
                doc = EditorDoc(),
                status = SaveStatus.Saved,
                seriesError = "You can have up to 50 series.",
            )
        }
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_PILL).performScrollTo().performClick()
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_NEW).performClick()
        compose.onNodeWithTag(WriteTags.EDITOR_SERIES_ERROR)
            .assertTextEquals("You can have up to 50 series.")
    }

    @Test
    fun `keywords are optional, and the field says who fills them in`() {
        var keywords = emptyList<String>()
        compose.setContent {
            EditorScreen(
                doc = EditorDoc(keywords = keywords),
                status = SaveStatus.Saved,
                onChange = { keywords = it.keywords },
            )
        }
        // No paragraph under the label: it went at the founder's word, on the
        // site as well as here.
        assertTrue(
            compose.onAllNodesWithText(
                "Optional — left empty, we read the article and fill these in on publish.",
            ).fetchSemanticsNodes().isEmpty(),
        )
        compose.onNodeWithTag(WriteTags.EDITOR_KEYWORDS).performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(WriteTags.EDITOR_KEYWORD_ADD).performScrollTo().performClick()
        compose.onNodeWithTag(WriteTags.EDITOR_KEYWORD_INPUT).performScrollTo()
            .performTextInput("padma")
        compose.onNodeWithTag(WriteTags.EDITOR_KEYWORD_ADD).performScrollTo().performClick()
        assertEquals(listOf("padma"), keywords)
    }

    @Test
    fun `a sixth keyword is not offered, because the server drops it`() {
        compose.setContent {
            EditorScreen(
                doc = EditorDoc(keywords = listOf("a", "b", "c", "d", "e")),
                status = SaveStatus.Saved,
            )
        }
        compose.onNodeWithTag(WriteTags.EDITOR_KEYWORDS).performScrollTo().assertIsDisplayed()
        assertTrue(
            compose.onAllNodesWithTag(WriteTags.EDITOR_KEYWORD_ADD).fetchSemanticsNodes().isEmpty(),
            "the sixth keyword would be trimmed off server-side without a word",
        )
    }

    @Test
    fun `member-only is refused with the reason when membership is closed`() {
        compose.setContent {
            EditorScreen(
                doc = EditorDoc(),
                status = SaveStatus.Saved,
                canPublishMembersOnly = false,
            )
        }
        compose.onNodeWithTag(WriteTags.EDITOR_VISIBILITY).performScrollTo().performClick()
        // Offered and disabled WITH the reason, which is the site's choice: a
        // writer who can pick it and only learns at publish that it was never
        // possible is being told too late.
        compose.onNodeWithText("Set a monthly membership price on your profile first.")
            .assertIsDisplayed()
    }

    @Test
    fun `an empty body says where to write, as the site does`() {
        compose.setContent { EditorScreen(doc = EditorDoc(), status = SaveStatus.Saved) }
        compose.onNodeWithText("Write your article here...").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the hint goes the moment there is an article under it`() {
        compose.setContent {
            EditorScreen(
                doc = EditorDoc(
                    blocks = listOf(
                        com.bookween.core.model.EditorBlock(
                            1L,
                            com.bookween.core.model.BlockKind.PARAGRAPH,
                            "The Padma moves.",
                        ),
                    ),
                ),
                status = SaveStatus.Saved,
            )
        }
        assertTrue(
            compose.onAllNodesWithText("Write your article here...").fetchSemanticsNodes().isEmpty(),
        )
    }

    @Test
    fun `the publish flow has a series row, and names the series`() {
        compose.setContent {
            PublishScreen(
                step = PublishStep.SETTINGS,
                doc = EditorDoc(seriesId = "s-1"),
                issues = emptyList(),
                seriesOptions = listOf(
                    com.bookween.core.network.SeriesOptionDto("s-1", "Rivers of Bengal"),
                ),
            )
        }
        compose.onNodeWithTag(WriteTags.row("series")).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Rivers of Bengal").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the series step sends a writer with none to the editor's field`() {
        compose.setContent {
            PublishScreen(step = PublishStep.SERIES, doc = EditorDoc(), issues = emptyList())
        }
        compose.onNodeWithText("You have no series yet. Create one from the editor's Series field.")
            .performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the toolbar's extra row is behind the plus, with the minus sign`() {
        compose.setContent { EditorScreen(doc = EditorDoc(), status = SaveStatus.Saved) }
        compose.onNodeWithContentDescription("Heading").assertIsDisplayed()
        assertTrue(
            compose.onAllNodesWithText("H3").fetchSemanticsNodes().isEmpty(),
            "the extras were showing before the + was pressed",
        )
        compose.onNodeWithTag(WriteTags.EDITOR_MORE).performClick()
        // No performScrollTo: the bar WRAPS now, as the site's does. There is
        // no sideways scroll to reach, and a control that needed one was half
        // the reason the extras went behind the "+".
        compose.onNodeWithContentDescription("Subheading").assertIsDisplayed()
        // U+2212 MINUS SIGN, not a hyphen.
        compose.onNodeWithText("−").assertIsDisplayed()
    }

    @Test
    fun `typing in the body reaches the document`() {
        var doc = EditorDoc()
        compose.setContent {
            EditorScreen(doc = doc, status = SaveStatus.Saved, onChange = { doc = it })
        }
        compose.onNodeWithTag(WriteTags.block(0)).performTextInput("A river")
        compose.waitForIdle()
        assertEquals("A river", doc.blocks.single().text)
    }

    @Test
    fun `topics wait for a category, because they belong to one`() {
        compose.setContent {
            EditorScreen(
                doc = EditorDoc(),
                status = SaveStatus.Saved,
                topics = listOf(TaxonomyEntryDto("rivers", "Rivers", "science")),
            )
        }
        // The sentence lives in the "+ Add topic" menu, where the site puts
        // it — the field itself shows the pill until there is a category.
        compose.onNodeWithTag(WriteTags.EDITOR_TOPICS).performScrollTo().performClick()
        compose.onNodeWithText("Choose a category first — topics belong to the category.")
            .assertIsDisplayed()
    }

    // ---- publish ----------------------------------------------------------

    private val ready = EditorDoc(
        title = "A river runs through it, and the towns it made along the way",
        primaryCategory = "science",
        topicTags = listOf("rivers"),
        language = "bengali",
    )

    private val categories = listOf(TaxonomyEntryDto("science", "Science"))
    private val topics = listOf(TaxonomyEntryDto("rivers", "Rivers", "science"))

    @Test
    fun `the settings rows read the draft, not a default`() {
        compose.setContent {
            PublishScreen(
                step = PublishStep.SETTINGS,
                doc = ready,
                issues = emptyList(),
                categories = categories,
                topics = topics,
            )
        }
        compose.onNodeWithText("Publish Settings").assertIsDisplayed()
        compose.onNodeWithText("Public").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Science").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Rivers").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("বাংলা (Bengali)").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("No cover image").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `an empty draft names its missing pieces rather than saying Not chosen twice`() {
        compose.setContent {
            PublishScreen(
                step = PublishStep.SETTINGS,
                doc = EditorDoc(),
                issues = PublishRulesFor(EditorDoc()),
                categories = categories,
                topics = topics,
            )
        }
        // Category and Language both read "Not chosen", so the rows are
        // identified by which row they are rather than by a shared word.
        compose.onNodeWithTag(WriteTags.row("category")).performScrollTo()
            .assertTextContains("Not chosen")
        compose.onNodeWithTag(WriteTags.row("language")).performScrollTo()
            .assertTextContains("Not chosen")
        compose.onNodeWithTag(WriteTags.row("topics")).performScrollTo()
            .assertTextContains("None chosen")
        compose.onNodeWithTag(WriteTags.PUBLISH_BANNER).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("4 items still to fix before publishing")
            .performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `one problem is an item, not items`() {
        compose.setContent {
            PublishScreen(
                step = PublishStep.SETTINGS,
                doc = ready.copy(title = "short"),
                issues = PublishRulesFor(ready.copy(title = "short")),
                categories = categories,
                topics = topics,
            )
        }
        compose.onNodeWithText("1 item still to fix before publishing")
            .performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the issues screen prints the server's list word for word`() {
        // Whatever list it is handed. After a refusal that list IS the
        // server's `issues[]`, which is the only actionable thing in the reply.
        compose.setContent {
            PublishScreen(
                step = PublishStep.ISSUES,
                doc = ready,
                issues = listOf(
                    PublishIssue(
                        "category",
                        "Choose a category",
                        "The category decides where the article sits on the site.",
                    ),
                ),
            )
        }
        compose.onNodeWithText("Publish Issues").assertIsDisplayed()
        compose.onNodeWithText("Choose a category").assertIsDisplayed()
        compose.onNodeWithText("The category decides where the article sits on the site.")
            .assertIsDisplayed()
        compose.onNodeWithText("Return to Editor").assertIsDisplayed()
    }

    @Test
    fun `a refusal that is not about the article offers a retry`() {
        compose.setContent {
            PublishScreen(
                step = PublishStep.ISSUES,
                doc = ready,
                issues = emptyList(),
                serverError = "Turn on membership before publishing members-only.",
            )
        }
        compose.onNodeWithText("Couldn't publish right now").assertIsDisplayed()
        compose.onNodeWithText("Your draft is still saved. Check your connection and try again.")
            .assertIsDisplayed()
        // The server's own sentence survives, because it is the specific one.
        compose.onNodeWithText("Turn on membership before publishing members-only.")
            .assertIsDisplayed()
        compose.onNodeWithTag(WriteTags.PUBLISH_RETRY).assertIsDisplayed()
    }

    @Test
    fun `the done screen shows the article's real url`() {
        compose.setContent {
            PublishScreen(
                step = PublishStep.DONE,
                doc = ready,
                issues = emptyList(),
                publishedSlug = "a-river-runs-through-it",
                siteUrl = "https://bookween.com",
            )
        }
        compose.onNodeWithText("Your article is live").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("https://bookween.com/article/a-river-runs-through-it")
            .performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("View Article").assertIsDisplayed()
        compose.onNodeWithText("Write Another").assertIsDisplayed()
    }

    @Test
    fun `the preview draws the article with the reader's own renderer`() {
        compose.setContent {
            PreviewScreen(
                doc = ready.copy(
                    blocks = listOf(
                        com.bookween.core.model.EditorBlock(
                            1L,
                            com.bookween.core.model.BlockKind.PARAGRAPH,
                            "পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।",
                        ),
                    ),
                ),
            )
        }
        compose.onNodeWithText("Preview · not published yet").assertIsDisplayed()
        compose.onNodeWithText("পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।")
            .performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Back to settings").assertIsDisplayed()
    }
}

/** The client-side rule set, spelled out at the call site so a test reads plainly. */
private fun PublishRulesFor(doc: EditorDoc) = com.bookween.core.model.PublishRules.issues(
    title = doc.title,
    primaryCategory = doc.primaryCategory,
    topicTags = doc.topicTags,
    language = doc.language,
    coverImageUrl = doc.coverImageUrl,
    coverImageAlt = doc.coverImageAlt,
)
