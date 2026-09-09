package com.bookween.core.database

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.bookween.core.model.ArticleParser
import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.FeedParser
import com.bookween.core.network.ArticleResult
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/**
 * The cache, against a real Room database.
 *
 * In-memory, but Room's own — the SQL is compiled and executed, so a query
 * that would fail on a device fails here. A faked DAO would prove only that
 * the fake was written the way the test expected, and the interesting things
 * at this layer are SQL: the ordering, the transaction, the trim.
 */
@RunWith(RobolectricTestRunner::class)
class CachedSourcesTest {

    private lateinit var db: BookweenDatabase
    private var clock = 1_000_000L

    private val realFeed = checkNotNull(
        FeedParser.parse(javaClass.getResourceAsStream("/feed-production.json")!!.reader().readText()),
    )
    private val realArticle = checkNotNull(
        ArticleParser.parse(javaClass.getResourceAsStream("/article-production.json")!!.reader().readText()),
    )

    @Before
    fun open() {
        db = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(), BookweenDatabase::class.java,
        ).allowMainThreadQueries().build()
    }

    @After fun close() = db.close()

    private fun feedSource(vararg answers: FeedResult): CachingFeedSource {
        val queue = ArrayDeque(answers.toList())
        val remote = object : FeedSource {
            override suspend fun page(cursor: FeedCursor) =
                if (queue.size > 1) queue.removeFirst() else queue.first()
        }
        return CachingFeedSource(remote, db.feed(), now = { clock })
    }

    private fun articleSource(vararg answers: ArticleResult): CachingArticleSource {
        val queue = ArrayDeque(answers.toList())
        val remote = object : ArticleSource {
            override suspend fun article(slugOrId: String) =
                if (queue.size > 1) queue.removeFirst() else queue.first()
        }
        return CachingArticleSource(remote, db.articles(), now = { clock })
    }

    @Test
    fun `a fetched feed is stored, and served when the network is gone`() = runTest {
        val online = feedSource(FeedResult.Page(realFeed))
        assertIs<FeedResult.Page>(online.page(FeedCursor()))

        val offline = feedSource(FeedResult.Offline("no route"))
        val served = assertIs<FeedResult.Page>(offline.page(FeedCursor()), "a stale feed beats no feed")
        assertEquals(realFeed.posts.size, served.page.posts.size)
        assertEquals(realFeed.posts.first().title, served.page.posts.first().title)
    }

    @Test
    fun `the cached feed keeps the SERVER's order, not a date sort`() = runTest {
        // The ranking is personal and computed server-side. Re-sorting locally
        // by publishedAt would quietly replace the product's feed with a
        // reverse-chronological list.
        feedSource(FeedResult.Page(realFeed)).page(FeedCursor())
        val served = assertIs<FeedResult.Page>(feedSource(FeedResult.Offline("x")).page(FeedCursor()))
        assertEquals(realFeed.posts.map { it.id }, served.page.posts.map { it.id })
    }

    @Test
    fun `an empty answer never wipes a good cache`() = runTest {
        feedSource(FeedResult.Page(realFeed)).page(FeedCursor())
        // A server returning nothing for a moment must not cost a reader the
        // last feed they could have seen.
        feedSource(FeedResult.Page(FeedPageDto(emptyList(), hasMore = false))).page(FeedCursor())
        val served = assertIs<FeedResult.Page>(feedSource(FeedResult.Offline("x")).page(FeedCursor()))
        assertEquals(realFeed.posts.size, served.page.posts.size)
    }

    @Test
    fun `a fresh feed replaces the old one rather than accumulating`() = runTest {
        feedSource(FeedResult.Page(realFeed)).page(FeedCursor())
        val half = realFeed.copy(posts = realFeed.posts.take(3))
        feedSource(FeedResult.Page(half)).page(FeedCursor())
        val served = assertIs<FeedResult.Page>(feedSource(FeedResult.Offline("x")).page(FeedCursor()))
        assertEquals(3, served.page.posts.size)
    }

    @Test
    fun `page two is not cached, because it only exists while someone is scrolling`() = runTest {
        val source = feedSource(FeedResult.Page(realFeed))
        source.page(FeedCursor(offset = 24))
        assertEquals(0, db.feed().posts().size)
    }

    @Test
    fun `staleness is measured, and an empty cache is always stale`() = runTest {
        assertTrue(feedSource(FeedResult.Page(realFeed)).isStale(), "an empty cache should be stale")
        feedSource(FeedResult.Page(realFeed)).page(FeedCursor())
        assertTrue(!feedSource(FeedResult.Page(realFeed)).isStale(), "a just-written cache is not stale")
        clock += FEED_MAX_AGE_MILLIS + 1
        assertTrue(feedSource(FeedResult.Page(realFeed)).isStale(), "an old cache should be stale")
    }

    @Test
    fun `an article read once is readable with no connection at all`() = runTest {
        articleSource(ArticleResult.Found(realArticle)).article("key")
        val offline = assertIs<ArticleResult.Found>(
            articleSource(ArticleResult.Offline("no route")).article("key"),
        )
        assertEquals(realArticle.title, offline.article.title)
        // The BODY survives, which is the whole point — 34 blocks of it.
        assertEquals(34, offline.article.content.blocks.size)
    }

    @Test
    fun `the body is stored as the server's own JSON, so a newer parser can re-read it`() = runTest {
        articleSource(ArticleResult.Found(realArticle)).article("key")
        val row = assertNotNull(db.articles().article("key"))
        assertTrue(row.contentJson.startsWith("{"), "the body was not stored as JSON")
        assertTrue("\"type\"" in row.contentJson)
    }

    @Test
    fun `a 401 or 403 is NEVER answered from cache`() = runTest {
        // The server saying this reader may not have it now. Serving the cached
        // copy would show a member's article to an account that lost access.
        articleSource(ArticleResult.Found(realArticle)).article("key")
        assertEquals(ArticleResult.NotAuthenticated, articleSource(ArticleResult.NotAuthenticated).article("key"))
        assertEquals(ArticleResult.NotVerified, articleSource(ArticleResult.NotVerified).article("key"))
        assertEquals(ArticleResult.NotFound, articleSource(ArticleResult.NotFound).article("key"))
    }

    @Test
    fun `an article never cached is not invented when offline`() = runTest {
        assertIs<ArticleResult.Offline>(articleSource(ArticleResult.Offline("x")).article("never-seen"))
    }

    @Test
    fun `the article cache is trimmed, so a long session does not fill the phone`() = runTest {
        for (i in 1..(BookweenDatabase.ARTICLE_LIMIT + 5)) {
            clock += 1000
            articleSource(ArticleResult.Found(realArticle)).article("key-$i")
        }
        assertEquals(BookweenDatabase.ARTICLE_LIMIT, db.articles().count())
        // The NEWEST survive: the oldest keys are the ones gone.
        assertEquals(null, db.articles().article("key-1"))
        assertNotNull(db.articles().article("key-${BookweenDatabase.ARTICLE_LIMIT + 5}"))
    }
}
