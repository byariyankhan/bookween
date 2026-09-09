package com.bookween.core.database

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * A feed card, kept so the app opens on something.
 *
 * The whole point for this audience: a reader on Bangladeshi mobile data
 * should see their feed the instant the app opens, not a spinner while a
 * request crosses the country. What is on screen may be a few minutes old;
 * what is NOT on screen is nothing at all.
 *
 * [position] preserves the server's ranking. Row order in SQLite is not a
 * promise, and the feed's order is the product — it is a personal ranking the
 * server computed, not a date sort we could reproduce locally.
 */
@Entity(tableName = "cached_post")
data class CachedPost(
    @PrimaryKey val id: String,
    val position: Int,
    val slug: String?,
    val title: String,
    val excerpt: String?,
    val topic: String?,
    val thumbnailUrl: String?,
    val authorName: String,
    val authorImage: String?,
    val authorBadgeSlug: String?,
    val readMinutes: Int,
    val publishedAt: String?,
    val publishedShort: String?,
    val views: Int,
    val likes: Int,
    val comments: Int,
    val membersOnly: Boolean,
    /** When this row was written, as epoch millis. Used for staleness only. */
    val cachedAt: Long,
)

/**
 * A whole article, body included.
 *
 * The body is stored as the raw Tiptap JSON rather than as parsed blocks: the
 * parser is the thing most likely to gain node types, and a cache holding
 * PARSED blocks would have to be migrated every time it did. Holding the
 * server's own JSON means an updated app re-reads old rows correctly.
 */
@Entity(tableName = "cached_article")
data class CachedArticle(
    @PrimaryKey val slugOrId: String,
    val title: String,
    val authorName: String,
    val authorBadgeSlug: String?,
    val publishedAt: String?,
    val publishedDate: String?,
    val readMinutes: Int?,
    val viewCount: Int?,
    val coverImageUrl: String?,
    val coverImageAlt: String?,
    val coverImageCredit: String?,
    val contentJson: String,
    val cachedAt: Long,
)
