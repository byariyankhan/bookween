package com.bookween.feature.write

import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import com.bookween.core.network.DraftDto

/**
 * The article as the editor holds it.
 *
 * Twelve columns exist on the row; nine are here. The three that are not are
 * absent for reasons, not by oversight:
 *
 * - `subtitle` is no longer editable anywhere on the site — only older posts
 *   carry one — so the app never sends the key and never blanks it.
 * - `keywords` are derived from the article on publish when empty, and the
 *   field's own helper line says so. Left empty, the server fills them in.
 * - `seriesId` has NO read endpoint. `/api/series` is POST-only and
 *   `/api/series/[id]` is PATCH/DELETE, so a client cannot list the writer's
 *   series to choose from. Drawing "Not in a series" for a draft that IS in
 *   one would be a fabrication, and offering an empty picker would be worse.
 *   The key is never sent, so a series set on the web survives every save
 *   made here — which is exactly what a partial update is for.
 *
 * There is no `isPublished` either, and that is not an omission: the draft
 * read answers 404 for a row with a `publishedAt`, with a comment saying that
 * letting it through "would give a native client an editing surface the web
 * does not offer for live articles". So a document here is always unpublished,
 * and an "Update Article" state would be a branch nothing can reach.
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
        clearCover = clearingCover,
    )
}
