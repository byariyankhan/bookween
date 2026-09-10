package com.bookween.core.model

/**
 * One reason a draft cannot be published, and the screen that fixes it.
 *
 * [step] is not decoration: the Publish Settings screen links each problem to
 * the row that resolves it rather than making a writer guess which of six
 * fields the sentence is about.
 */
data class PublishIssue(val step: String, val title: String, val detail: String)

/**
 * Every reason at once.
 *
 * This is a PORT of `apps/web/src/lib/publish-validation.ts`, and the port
 * exists for exactly one reason: the Publish Settings screen has to say "2
 * items still to fix before publishing" BEFORE anything is sent, which is what
 * the web's own screen does by importing the same module the endpoint imports.
 *
 * The server remains the authority. When `POST /api/articles/{id}/publish`
 * refuses, its `issues[]` array is rendered verbatim and REPLACES whatever
 * this computed — because the server checks things this cannot see (whether
 * the category is still active in the live table, whether the language id is
 * one of the sixteen) and because a rule that changed on the server must not
 * be argued with by an APK compiled last month.
 */
object PublishRules {

    fun issues(
        title: String,
        primaryCategory: String?,
        topicTags: List<String>,
        language: String?,
        coverImageUrl: String?,
        coverImageAlt: String?,
    ): List<PublishIssue> {
        val issues = mutableListOf<PublishIssue>()
        val length = ArticleTitle.measure(title)

        if (length < ArticleTitle.MIN_LENGTH || length > ArticleTitle.MAX_LENGTH) {
            issues += PublishIssue(
                step = "editor",
                title = "Title length is out of range",
                detail = "A title must be between ${ArticleTitle.MIN_LENGTH} and " +
                    "${ArticleTitle.MAX_LENGTH} characters (currently $length).",
            )
        }

        if (primaryCategory.isNullOrBlank()) {
            issues += PublishIssue(
                step = "category",
                title = "Choose a category",
                detail = "The category decides where the article sits on the site.",
            )
        }

        if (topicTags.isEmpty()) {
            issues += PublishIssue(
                step = "topics",
                title = "Choose at least one topic",
                detail = "Topics help readers discover the article.",
            )
        }

        // Stricter than the web screen's presence check, matching the ENDPOINT:
        // it demands an id from the sixteen, so a draft carrying a label rather
        // than an id is refused here too instead of at the last step.
        if (!Languages.isLanguageId(language)) {
            issues += PublishIssue(
                step = "language",
                title = "Choose a language",
                detail = "Readers only see articles in the languages they read.",
            )
        }

        // Only when there IS a cover. An article without one is not missing a
        // description of a picture it does not have.
        if (!coverImageUrl.isNullOrBlank() && coverImageAlt.isNullOrBlank()) {
            issues += PublishIssue(
                step = "cover",
                title = "Cover alt text missing",
                detail = "Add meaningful alt text for the cover image.",
            )
        }

        return issues
    }

    /** `MAX_COVER_ALT_LENGTH` — the server trims to it, so the field stops there. */
    const val MAX_COVER_ALT_LENGTH = 280

    /** `coverImageCredit` is trimmed to 240 server-side. */
    const val MAX_COVER_CREDIT_LENGTH = 240

    /** `MAX_TOPIC_TAGS`. A sixth chip is dropped by the server, silently. */
    const val MAX_TOPIC_TAGS = 5

    /**
     * `MAX_KEYWORDS` on the site's field, `MAX_TAGS` in the draft route — the
     * same five. A sixth is trimmed off server-side without a word, so the
     * "+" simply stops being offered at five.
     */
    const val MAX_KEYWORDS = 5

    /** `MAX_SERIES_TITLE_LENGTH`, the cap the inline "New series" input takes. */
    const val MAX_SERIES_TITLE_LENGTH = 100
}
