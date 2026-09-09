package com.bookween.feature.reader

import androidx.compose.ui.test.assertContentDescriptionEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import com.bookween.core.model.CommentDto
import com.bookween.core.model.CommentPageDto
import com.bookween.core.model.CommentUserDto
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertTrue

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class EngagementTest {

    @get:Rule val compose = createComposeRule()

    private fun user(name: String = "আরিয়ান খান") = CommentUserDto(
        id = "u2", name = name, initials = "আখ", color = "avatar-3", image = null,
        profileHref = "/id/ariyan70", badgeSlug = "author",
    )

    private fun comment(
        id: String = "c1",
        body: String = "লেখাটা দারুণ লাগল",
        parentId: String? = null,
        likeCount: Int = 0,
        isLiked: Boolean = false,
        isOwn: Boolean = false,
        replies: List<CommentDto> = emptyList(),
    ) = CommentDto(
        id = id, articleId = "a1", parentId = parentId, body = body, likeCount = likeCount,
        isLiked = isLiked, createdAt = "2026-09-09T10:00:00Z", timestamp = "2h ago",
        isOwn = isOwn, user = user(), replies = replies,
    )

    private val article = Article(
        id = "a1",
        title = "A river runs through it",
        authorName = "আরিয়ান খান",
        authorId = "u2",
        authorCode = "ariyan70",
        shareUrl = "https://bookween.com/article/a-river",
        likeCount = 1250,
        commentCount = 7,
        readMinutes = 5,
    )

    // ---- the counts --------------------------------------------------------

    @Test
    fun `the bar prints the engagement row's own shortening, not the header's`() {
        // The site has three formatCounts that disagree and this screen draws
        // two of them: the header says "1.3K" for 1250 and keeps a trailing
        // zero at 1000; the bar trims it.
        assertEquals("1.3K", formatEngagementCount(1250))
        assertEquals("1K", formatEngagementCount(1000))
        assertEquals("1M", formatEngagementCount(1_000_000))
        assertEquals("1.5M", formatEngagementCount(1_500_000))
        assertEquals("999", formatEngagementCount(999))
        // And the header's, unchanged, a few hundred pixels above it.
        assertEquals("1.0K", formatCount(1000))
    }

    // ---- the bar -----------------------------------------------------------

    @Test
    fun `the bar and the header round the same number differently, on screen`() {
        // 1250 reads "1.3K" in both, which is why the assertion below uses
        // 1000: the header keeps toFixed(1)'s trailing zero and the bar trims
        // it. Getting this wrong would print a number the website does not.
        compose.setContent {
            ArticleScreen(article.copy(likeCount = 1000, viewCount = 1000), signedIn = true)
        }
        compose.onNodeWithText("1K").performScrollTo().assertIsDisplayed()
        // The header's own count, a few hundred pixels up, unchanged — its own
        // text node since the eye icon went in beside it.
        compose.onNodeWithText("1.0K").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the bar draws what the reader has already done`() {
        compose.setContent {
            ArticleScreen(article.copy(reaction = "like", isBookmarked = true), signedIn = true)
        }
        compose.onNodeWithTag(ReaderTags.ENGAGEMENT).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("1.3K").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(ReaderTags.HEADER_BOOKMARK).assertContentDescriptionEquals("Remove bookmark")
        compose.onNodeWithText("Saved").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `an untouched article offers Save rather than Saved`() {
        // BY TAG, because there are two of them now and that is correct: the
        // site draws Save in the phone's header AND in the engagement row, off
        // one shared bookmark state. A test that matched the label alone was
        // asserting on whichever happened to be first.
        compose.setContent { ArticleScreen(article, signedIn = true) }
        compose.onNodeWithTag(ReaderTags.HEADER_BOOKMARK).assertContentDescriptionEquals("Save article")
        compose.onNodeWithTag(ReaderTags.BOOKMARK).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Save").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a signed-out reader still sees the buttons and is taken to sign in`() {
        // The site's convention for Follow and Message too: never hidden. And
        // the thread itself is PUBLIC — the comments endpoint takes no session
        // — so a visitor reads it and is offered sign-in only to write.
        compose.setContent {
            ArticleScreen(
                article,
                signedIn = false,
                comments = CommentState(page(comment())),
            )
        }
        compose.onNodeWithTag(ReaderTags.LIKE).performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(ReaderTags.FOLLOW).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("লেখাটা দারুণ লাগল").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(ReaderTags.SIGN_IN_TO_COMMENT).performScrollTo().assertIsDisplayed()
        // …and no composer for someone who cannot post.
        assertTrue(
            compose.onAllNodesWithTag(ReaderTags.COMMENT_SEND).fetchSemanticsNodes().isEmpty(),
        )
    }

    // ---- follow ------------------------------------------------------------

    @Test
    fun `a writer is not offered Follow on their own byline`() {
        // Their own view is not counted server-side either; offering the
        // button would be the app lying about what a tap does.
        compose.setContent { ArticleScreen(article.copy(isAuthor = true), signedIn = true) }
        assertTrue(compose.onAllNodesWithTag(ReaderTags.FOLLOW).fetchSemanticsNodes().isEmpty())
    }

    @Test
    fun `following says Following`() {
        compose.setContent {
            ArticleScreen(article.copy(isFollowingAuthor = true), signedIn = true)
        }
        compose.onNodeWithText("Following").performScrollTo().assertIsDisplayed()
    }

    // ---- the thread --------------------------------------------------------

    private fun page(vararg comments: CommentDto, total: Int = comments.size, threads: Int = comments.size) =
        CommentPageDto(comments.toList(), total, threads)

    @Test
    fun `the thread draws its comments and its replies under them`() {
        compose.setContent {
            ArticleScreen(
                article,
                signedIn = true,
                comments = CommentState(
                    page(
                        comment(replies = listOf(comment(id = "c2", body = "ধন্যবাদ", parentId = "c1"))),
                        total = 2,
                        threads = 1,
                    ),
                ),
            )
        }
        compose.onNodeWithText("2 comments").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("লেখাটা দারুণ লাগল").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("ধন্যবাদ").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `one comment is a comment, not comments`() {
        compose.setContent {
            ArticleScreen(article, signedIn = true, comments = CommentState(page(comment())))
        }
        compose.onNodeWithText("1 comment").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `an empty thread says so`() {
        compose.setContent {
            ArticleScreen(article, signedIn = true, comments = CommentState(page()))
        }
        compose.onNodeWithText("No comments yet.").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a reply is not offered a reply of its own`() {
        // The server refuses a reply to a reply, so it is not offered here
        // rather than offered and rejected.
        val reply = comment(id = "c2", parentId = "c1", body = "ধন্যবাদ")
        compose.setContent {
            ArticleScreen(
                article,
                signedIn = true,
                comments = CommentState(page(comment(replies = listOf(reply)), total = 2, threads = 1)),
            )
        }
        compose.onNodeWithTag(ReaderTags.commentReply("c1")).performScrollTo().assertIsDisplayed()
        assertTrue(
            compose.onAllNodesWithTag(ReaderTags.commentReply("c2")).fetchSemanticsNodes().isEmpty(),
        )
    }

    @Test
    fun `only your own comment offers Delete`() {
        compose.setContent {
            ArticleScreen(
                article,
                signedIn = true,
                comments = CommentState(page(comment(isOwn = true), comment(id = "c3"))),
            )
        }
        compose.onNodeWithTag(ReaderTags.commentDelete("c1")).performScrollTo().assertIsDisplayed()
        assertTrue(
            compose.onAllNodesWithTag(ReaderTags.commentDelete("c3")).fetchSemanticsNodes().isEmpty(),
        )
    }

    @Test
    fun `a comment cannot be posted empty`() {
        compose.setContent {
            ArticleScreen(article, signedIn = true, comments = CommentState(page()))
        }
        compose.onNodeWithTag(ReaderTags.COMMENT_SEND).performScrollTo().assertIsNotEnabled()
    }

    @Test
    fun `typing reaches the draft`() {
        var draft = ""
        compose.setContent {
            ArticleScreen(
                article,
                signedIn = true,
                comments = CommentState(page(), draft = draft),
                comment = CommentActions(onDraft = { draft = it }),
            )
        }
        compose.onNodeWithTag(ReaderTags.COMMENT_FIELD).performScrollTo().performTextInput("ভাল")
        compose.waitForIdle()
        assertEquals("ভাল", draft)
    }

    @Test
    fun `a refused comment says what the server said`() {
        compose.setContent {
            ArticleScreen(
                article,
                signedIn = true,
                comments = CommentState(page(), error = "Comment can't be empty"),
            )
        }
        compose.onNodeWithTag(ReaderTags.COMMENT_ERROR).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Comment can't be empty").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `load more appears only while threads are left`() {
        compose.setContent {
            ArticleScreen(
                article,
                signedIn = true,
                comments = CommentState(page(comment(), total = 12, threads = 4)),
            )
        }
        compose.onNodeWithTag(ReaderTags.COMMENT_MORE).performScrollTo().assertIsDisplayed()
    }

    // ---- the local edits the thread makes to itself ------------------------

    @Test
    fun `a new comment goes to the front, where the newest one belongs`() {
        val before = page(comment(id = "c1"), total = 1, threads = 1)
        val after = insert(before, comment(id = "c2", body = "new"))
        assertEquals(listOf("c2", "c1"), after.comments.map { it.id })
        assertEquals(2, after.totalCount)
        assertEquals(2, after.threadCount)
    }

    @Test
    fun `a reply joins its parent and does not become a thread`() {
        val before = page(comment(id = "c1"), total = 1, threads = 1)
        val after = insert(before, comment(id = "c2", parentId = "c1", body = "reply"))
        assertEquals(1, after.comments.size)
        assertEquals(listOf("c2"), after.comments.single().replies.map { it.id })
        assertEquals(2, after.totalCount)
        // A reply is not a new thread, so the thread count is unchanged — and
        // "load more" keys off it.
        assertEquals(1, after.threadCount)
    }

    @Test
    fun `a like moves the count on the comment it was given to, replies included`() {
        val before = page(
            comment(id = "c1", likeCount = 2, replies = listOf(comment(id = "c2", parentId = "c1"))),
        )
        val liked = relike(before, "c2", liked = true)
        assertEquals(1, liked.comments.single().replies.single().likeCount)
        assertTrue(liked.comments.single().replies.single().isLiked)
        // And the parent is untouched.
        assertEquals(2, liked.comments.single().likeCount)
    }

    @Test
    fun `unliking never takes a count below zero`() {
        val before = page(comment(id = "c1", likeCount = 0, isLiked = true))
        assertEquals(0, relike(before, "c1", liked = false).comments.single().likeCount)
    }

    @Test
    fun `deleting a thread takes its replies with it, as the server does`() {
        val before = page(
            comment(id = "c1", replies = listOf(comment(id = "c2", parentId = "c1"))),
            total = 2,
            threads = 1,
        )
        val after = remove(before, "c1")
        assertEquals(emptyList<String>(), after.comments.map { it.id })
        assertEquals(0, after.totalCount)
        assertEquals(0, after.threadCount)
    }

    @Test
    fun `deleting a reply leaves its thread standing`() {
        val before = page(
            comment(id = "c1", replies = listOf(comment(id = "c2", parentId = "c1"))),
            total = 2,
            threads = 1,
        )
        val after = remove(before, "c2")
        assertEquals(listOf("c1"), after.comments.map { it.id })
        assertEquals(emptyList<String>(), after.comments.single().replies.map { it.id })
        assertEquals(1, after.totalCount)
        assertEquals(1, after.threadCount)
    }
}
