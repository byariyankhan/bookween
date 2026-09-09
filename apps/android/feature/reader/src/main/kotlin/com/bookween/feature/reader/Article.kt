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
)
