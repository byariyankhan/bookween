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
    const val QUOTE_RULE = "reader:quote-rule"
    const val QUOTE_BODY = "reader:quote-body"
    const val ARTICLE_IMAGE = "reader:article-image"
    const val BACK = "reader:back"
    const val SHARE = "reader:share"
    const val TITLE = "reader:title"
    const val LOADING = "reader:loading"
    const val RETRY = "reader:retry"
}
