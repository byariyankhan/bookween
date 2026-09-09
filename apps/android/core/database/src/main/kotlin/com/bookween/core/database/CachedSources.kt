package com.bookween.core.database

import com.bookween.core.model.ArticleDto
import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.TiptapParser
import com.bookween.core.network.ArticleResult
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource

/**
 * How old a cached feed may be before it is refreshed anyway.
 *
 * Fifteen minutes is a reading app's rhythm, not a chat app's: an article
 * published while someone was on the bus can wait for the next open.
 */
const val FEED_MAX_AGE_MILLIS: Long = 15 * 60 * 1000

/**
 * The feed, cache first.
 *
 * The order matters and it is the product decision here: ask the network,
 * and if the network cannot answer, serve what is stored rather than an
 * error. A reader on a train through Bangladesh should get their feed, not
 * "you appear to be offline" over an empty screen.
 *
 * Only the FIRST page is cached. Page two exists because someone is already
 * scrolling, and storing it would trade disk for a case that only arises while
 * the app is open and the network is already answering.
 */
class CachingFeedSource(
    private val remote: FeedSource,
    private val dao: FeedDao,
    private val now: () -> Long = System::currentTimeMillis,
) : FeedSource {

    override suspend fun page(cursor: FeedCursor): FeedResult {
        val firstPage = cursor.offset == 0 && cursor.excludeIds.isEmpty()
        if (!firstPage) return remote.page(cursor)

        val result = remote.page(cursor)
        return when (result) {
            is FeedResult.Page -> {
                // Never overwrite a good cache with an empty answer: a server
                // returning nothing for a moment would otherwise wipe the last
                // feed a reader could have seen.
                if (result.page.posts.isNotEmpty()) {
                    dao.replaceAll(result.page.posts.mapIndexed { index, post -> post.toEntity(index, now()) })
                }
                result
            }
            // Everything else, cache first. A stale feed beats no feed.
            is FeedResult.Offline, is FeedResult.Failed, is FeedResult.RateLimited -> {
                val cached = dao.posts()
                if (cached.isEmpty()) result
                else FeedResult.Page(FeedPageDto(posts = cached.map { it.toDto() }, hasMore = false))
            }
        }
    }

    /** True when the stored feed is old enough to be worth refreshing on open. */
    suspend fun isStale(): Boolean {
        val oldest = dao.oldestCachedAt() ?: return true
        return now() - oldest > FEED_MAX_AGE_MILLIS
    }
}

/**
 * An article, cache first — and here the cache is the feature, not an
 * optimisation: an article read once is readable again with no connection at
 * all.
 */
class CachingArticleSource(
    private val remote: ArticleSource,
    private val dao: ArticleDao,
    private val now: () -> Long = System::currentTimeMillis,
) : ArticleSource {

    override suspend fun article(slugOrId: String): ArticleResult =
        when (val result = remote.article(slugOrId)) {
            is ArticleResult.Found -> {
                dao.insert(result.article.toEntity(slugOrId, now()))
                dao.trimTo(BookweenDatabase.ARTICLE_LIMIT)
                result
            }
            // A reader who lost signal mid-article gets the article, not an
            // error page over something they already had.
            is ArticleResult.Offline, is ArticleResult.Failed, is ArticleResult.RateLimited ->
                dao.article(slugOrId)?.let { ArticleResult.Found(it.toDto()) } ?: result
            // NOT the authentication states. A 401 or a 403 is the server
            // saying this reader may not have it NOW, and answering from cache
            // would show a member's article to an account that has lost access.
            ArticleResult.NotAuthenticated, ArticleResult.NotVerified, ArticleResult.NotFound -> result
        }
}

internal fun PostPreviewDto.toEntity(position: Int, at: Long) = CachedPost(
    id = id, position = position, slug = slug, title = title, excerpt = excerpt, topic = topic,
    thumbnailUrl = thumbnailUrl, authorName = authorName, authorImage = authorImage,
    authorBadgeSlug = authorBadgeSlug, readMinutes = readMinutes, publishedAt = publishedAt,
    publishedShort = publishedShort, views = views, likes = likes, comments = comments,
    membersOnly = membersOnly, cachedAt = at,
)

internal fun CachedPost.toDto() = PostPreviewDto(
    id = id, slug = slug, title = title, excerpt = excerpt, topic = topic, thumbnailUrl = thumbnailUrl,
    authorName = authorName, authorImage = authorImage, authorBadgeSlug = authorBadgeSlug,
    readMinutes = readMinutes, publishedAt = publishedAt, publishedShort = publishedShort,
    views = views, likes = likes, comments = comments, membersOnly = membersOnly,
)

internal fun ArticleDto.toEntity(key: String, at: Long) = CachedArticle(
    slugOrId = key, title = title, authorName = authorName, authorBadgeSlug = authorBadgeSlug,
    publishedAt = publishedAt, publishedDate = publishedDate, readMinutes = readMinutes,
    viewCount = viewCount, coverImageUrl = coverImageUrl, coverImageAlt = coverImageAlt,
    coverImageCredit = coverImageCredit, contentJson = contentJson, cachedAt = at,
)

/**
 * A cached article carries the ARTICLE and none of the reader's state.
 *
 * There is no column for a like, a bookmark or a follow, and there should not
 * be. The cache exists so an article read once stays readable with no
 * connection; it was never a record of what this reader did to it, and only
 * the server knows that. So those fields come back at their neutral values and
 * the engagement row draws as untouched — which is the honest thing for a row
 * whose truth is elsewhere, and the buttons say so plainly when a tap on them
 * cannot reach the server either.
 *
 * `authorId` is empty for the same reason, which is also what suppresses
 * Follow on a cached read: there is nobody to follow without an id.
 */
internal fun CachedArticle.toDto() = ArticleDto(
    id = slugOrId, slug = slugOrId, title = title, subtitle = null, authorName = authorName,
    authorImage = null, authorBadgeSlug = authorBadgeSlug, publishedAt = publishedAt,
    publishedDate = publishedDate, readMinutes = readMinutes, viewCount = viewCount, likeCount = null,
    coverImageUrl = coverImageUrl, coverImageAlt = coverImageAlt, coverImageCredit = coverImageCredit,
    isMembersOnly = false, paywalled = false, content = TiptapParser.parse(contentJson),
    contentJson = contentJson,
    authorId = "", authorCode = null, shareUrl = null, commentCount = 0,
    isBookmarked = false, reaction = null, isFollowingAuthor = false, isAuthor = false,
    comments = null,
    // Nothing to suggest offline. The cache holds articles a reader opened,
    // not the server's ranking of what to read next, and inventing a "related"
    // list out of whatever happens to be cached would be a fabrication.
    suggested = emptyList(),
)
