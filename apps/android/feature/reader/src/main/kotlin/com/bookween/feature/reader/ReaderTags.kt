package com.bookween.feature.reader

/**
 * Test tags for the parts of an article whose LAYOUT has to be asserted rather
 * than its text.
 *
 * A quote's accent rule draws no words, so nothing else identifies it — and it
 * is exactly the sort of element that quietly stops lining up with what it
 * marks when a reader turns the system font up.
 */
object ReaderTags {
    /** The article's own shape, shimmering, while it is fetched. */
    const val SKELETON = "reader:skeleton"

    const val QUOTE_RULE = "reader:quote-rule"
    const val QUOTE_BODY = "reader:quote-body"
    const val ARTICLE_IMAGE = "reader:article-image"
    const val BACK = "reader:back"
    const val SHARE = "reader:share"

    /**
     * Save, in the header — distinct from BOOKMARK, the pill in the
     * engagement row. The site draws the same article's saved state twice
     * on a phone and shares one state between them, so a test that asserts
     * on the wrong one proves nothing about the other.
     */
    const val HEADER_BOOKMARK = "reader:header-bookmark"
    const val TITLE = "reader:title"
    const val RETRY = "reader:retry"

    // The engagement row and the thread under it.
    const val ENGAGEMENT = "reader:engagement"
    const val LIKE = "reader:like"
    const val COMMENTS = "reader:comments"
    const val BOOKMARK = "reader:bookmark"
    const val SHARE_PILL = "reader:share-pill"
    const val FOLLOW = "reader:follow"
    const val THREAD = "reader:thread"
    const val COMMENT_FIELD = "reader:comment-field"
    const val COMMENT_SEND = "reader:comment-send"
    const val COMMENT_MORE = "reader:comment-more"
    const val COMMENT_ERROR = "reader:comment-error"
    const val SIGN_IN_TO_COMMENT = "reader:comment-signin"

    const val RELATED = "reader:related"
    const val RELATED_TOGGLE = "reader:related-toggle"
    fun comment(id: String) = "reader:comment:$id"
    fun commentLike(id: String) = "reader:comment:$id:like"
    fun commentReply(id: String) = "reader:comment:$id:reply"
    fun commentDelete(id: String) = "reader:comment:$id:delete"
}
