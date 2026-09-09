package com.bookween.feature.reader

import com.bookween.core.model.TiptapDocument

/**
 * Everything the reader screen draws above the body.
 *
 * Deliberately a plain data class and not the API's response type: there is no
 * network module yet, and when there is, mapping into this is one function. A
 * screen that takes the wire format is a screen that changes when the wire
 * format does.
 *
 * The field names match `GET /api/v1/articles/{slugOrId}` so that mapping stays
 * obvious — `publishedDate` is the web's own formatted string, and the ISO
 * `publishedAt` is not here because the phone formats from its own locale (see
 * the ISO-instants work on the server side).
 */
data class Article(
    val id: String = "",
    val title: String,
    val authorName: String,
    val authorBadge: String? = null,
    val publishedAt: String? = null,
    val readMinutes: Int? = null,
    val viewCount: Int? = null,
    val coverImageUrl: String? = null,
    val coverImageAlt: String? = null,
    val coverImageCredit: String? = null,
    val content: TiptapDocument = TiptapDocument.EMPTY,

    // ---- the byline, and what this reader has done ------------------------

    val authorId: String = "",
    /** The profile code, so the byline opens `/id/{code}` rather than nothing. */
    val authorCode: String? = null,
    val authorImage: String? = null,
    /**
     * What to read next, as the server ranked it.
     *
     * Carried on the article rather than fetched separately because the
     * article response already contains it — one request, one screen.
     */
    val suggested: List<com.bookween.core.model.PostPreviewDto> = emptyList(),
    /** The canonical URL the server built. Never assembled from the slug here. */
    val shareUrl: String? = null,
    val likeCount: Int = 0,
    val commentCount: Int = 0,
    val isBookmarked: Boolean = false,
    /** "like", "dislike", or null. */
    val reaction: String? = null,
    val isFollowingAuthor: Boolean = false,
    /**
     * Whether the reader wrote it.
     *
     * A writer is not offered Follow on their own byline, and their own view is
     * not counted server-side — offering the buttons anyway would be the app
     * lying about what a tap does.
     */
    val isAuthor: Boolean = false,
)
