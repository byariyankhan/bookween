package com.bookween.feature.write

import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import com.bookween.core.network.DraftDto

/**
 * The article as the editor holds it.
 *
 * Twelve columns exist on the row; eleven are here. The one that is not is
 * absent for a reason, not by oversight: `subtitle` is no longer editable
 * anywhere on the site — only older posts carry one — so the app never sends
 * the key and never blanks it.
 *
 * `keywords` and `seriesId` used to be missing too, and the reason was true
 * when it was written: `/api/series` is POST-only, so nothing could list the
 * writer's series to choose from. `/api/v1/me/series` — built for My Series —
 * is that list, so the picker the site has always drawn on a phone is drawn
 * here as well.
 *
 * `isPublished` is here now. It could not be before: the draft read answered
 * 404 for a row with a `publishedAt`, on a reason that was simply wrong — the
 * site's editor DOES open a live article, and its button says "Update". An
 * app that could delete a published article but never open one is what the
 * founder reported on 2026-09-10.
 */
data class EditorDoc(
    val title: String = "",
    val blocks: List<EditorBlock> = listOf(EditorBlock(1L, BlockKind.PARAGRAPH)),
    val primaryCategory: String? = null,
    val topicTags: List<String> = emptyList(),
    val language: String? = null,
    val visibility: String = "public",
    val coverImageUrl: String? = null,
    val coverImageCredit: String? = null,
    val coverImageAlt: String? = null,
    val seriesId: String? = null,
    val keywords: List<String> = emptyList(),
    /** Already live: the buttons say "Update", and publishing keeps the slug. */
    val isPublished: Boolean = false,
) {
    /** The next block id. Ids are local and only have to be unique in this list. */
    fun nextBlockId(): Long = (blocks.maxOfOrNull { it.id } ?: 0L) + 1L

    companion object {
        fun from(draft: DraftDto) = EditorDoc(
            title = draft.title,
            // A row whose content parsed to nothing still needs somewhere to
            // type. An empty block list would render an editor with no field.
            blocks = draft.blocks.ifEmpty { listOf(EditorBlock(1L, BlockKind.PARAGRAPH)) },
            primaryCategory = draft.primaryCategory,
            topicTags = draft.topicTags,
            language = draft.language,
            visibility = draft.visibility,
            coverImageUrl = draft.coverImageUrl,
            coverImageCredit = draft.coverImageCredit,
            coverImageAlt = draft.coverImageAlt,
            seriesId = draft.seriesId,
            keywords = draft.keywords,
            isPublished = draft.isPublished,
        )
    }
}

/**
 * What changed between two versions of the document, as keys to send.
 *
 * This is where the partial update is actually decided, and it is a diff
 * rather than a snapshot for the reason the draft route's own comment gives:
 * sending every column is what blanked writers' articles. A field that did
 * not change is not in the body at all.
 */
internal fun patchBetween(before: EditorDoc, after: EditorDoc): DraftPatch {
    val clearingCover = before.coverImageUrl != null && after.coverImageUrl == null
    // "No series" is a choice a writer makes, so it has to reach the server as
    // a present-and-null key — the same thing clearing a cover does. Without
    // it, taking an article OUT of a series would send nothing at all and the
    // article would stay in it.
    val clearingSeries = before.seriesId != null && after.seriesId == null
    return DraftPatch(
        title = after.title.takeIf { it != before.title },
        blocks = after.blocks.takeIf { it != before.blocks },
        primaryCategory = after.primaryCategory?.takeIf { it != before.primaryCategory },
        topicTags = after.topicTags.takeIf { it != before.topicTags },
        language = after.language?.takeIf { it != before.language },
        visibility = after.visibility.takeIf { it != before.visibility },
        coverImageUrl = after.coverImageUrl?.takeIf { it != before.coverImageUrl },
        // The credit and the alt travel with a cover that is being set, and
        // separately when only they change.
        coverImageCredit = if (clearingCover) null
        else after.coverImageCredit?.takeIf { it != before.coverImageCredit },
        coverImageAlt = if (clearingCover) null
        else after.coverImageAlt?.takeIf { it != before.coverImageAlt },
        seriesId = after.seriesId?.takeIf { it != before.seriesId },
        // A list, unlike a string, is sent whenever it differs — including
        // when it becomes empty, which is how a writer removes their last
        // keyword and gets the publish-time fill-in back.
        keywords = after.keywords.takeIf { it != before.keywords },
        clearCover = clearingCover,
        clearSeries = clearingSeries,
    )
}
