package com.bookween.core.model

/**
 * How long a title has to be, and the line that says so.
 *
 * FORTY, not fifty. `apps/web/src/lib/article-title.ts` is the source, and it
 * is worth naming the two places that disagree with it: `AI_HANDOFF.md` says
 * "50–100" and the api-contract's publish-400 description said "title length
 * 50-100" until it was corrected. A port that trusted either would refuse
 * titles the server accepts and accept titles it refuses.
 */
object ArticleTitle {
    const val MIN_LENGTH = 40
    const val MAX_LENGTH = 100

    /**
     * The counter under the title field, character for character.
     *
     * The site hides this below 768px — a phone gets no counter at all, and a
     * writer discovers the rule only when publishing refuses. That is the one
     * behaviour on this screen deliberately NOT ported: the phone is where
     * Bookween is written, so the counter is always visible here.
     */
    fun counter(length: Int): String = "$length/$MAX_LENGTH characters (minimum $MIN_LENGTH)"

    /** The trimmed length the server measures, not the raw field length. */
    fun measure(title: String): Int = title.trim().length

    fun isPublishable(title: String): Boolean =
        measure(title) in MIN_LENGTH..MAX_LENGTH
}
