package com.bookween.feature.write

import com.bookween.core.model.EditorBlock
import com.bookween.core.network.ApplyResult
import com.bookween.core.network.CategoriesResult
import com.bookween.core.network.DeleteDraftResult
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.DocumentResult
import com.bookween.core.network.DraftResult
import com.bookween.core.network.DraftSummaryDto
import com.bookween.core.network.HubResult
import com.bookween.core.network.ImageUploadResult
import com.bookween.core.network.PublishResult
import com.bookween.core.network.CreateSeriesResult
import com.bookween.core.network.SaveDraftResult
import com.bookween.core.network.SeriesListResult
import com.bookween.core.network.SearchResult
import com.bookween.core.network.TaxonomyResult
import com.bookween.core.network.VerificationSource
import com.bookween.core.network.WriteSource
import com.bookween.core.network.WriterGate
import com.bookween.core.model.TaxonomyDto

/** A [WriteSource] that answers whatever a test told it to, and records what it was asked. */
class FakeWriteSource(
    var gate: WriterGate = WriterGate.Allowed("science", "Science"),
    var drafts: List<DraftSummaryDto> = emptyList(),
    var draft: DraftResult = DraftResult.NotFound,
    var save: SaveDraftResult = SaveDraftResult.Saved("2026-09-09T12:00:00Z"),
    var publish: PublishResult = PublishResult.Published("a-slug"),
    var delete: DeleteDraftResult = DeleteDraftResult.Deleted,
    var upload: ImageUploadResult = ImageUploadResult.Uploaded("https://cdn/x.webp"),
    var series: SeriesListResult = SeriesListResult.Found(emptyList()),
    var createSeries: CreateSeriesResult = CreateSeriesResult.Failed("no test asked"),
) : WriteSource {

    val saves = mutableListOf<SavedBody>()
    var gateCalls = 0

    data class SavedBody(
        val title: String?,
        val blocks: List<EditorBlock>?,
        val primaryCategory: String?,
        val topicTags: List<String>?,
        val language: String?,
        val visibility: String?,
        val coverImageUrl: String?,
        val coverImageCredit: String?,
        val coverImageAlt: String?,
        val seriesId: String?,
        val keywords: List<String>?,
        val clearCover: Boolean,
        val clearSeries: Boolean,
    )

    val seriesCreated = mutableListOf<String>()

    override suspend fun gate(): WriterGate {
        gateCalls++
        return gate
    }

    override suspend fun drafts(): List<DraftSummaryDto> = drafts

    override suspend fun draft(id: String): DraftResult = draft

    override suspend fun saveDraft(
        id: String,
        title: String?,
        subtitle: String?,
        blocks: List<EditorBlock>?,
        primaryCategory: String?,
        topicTags: List<String>?,
        language: String?,
        visibility: String?,
        coverImageUrl: String?,
        coverImageCredit: String?,
        coverImageAlt: String?,
        seriesId: String?,
        keywords: List<String>?,
        clearCover: Boolean,
        clearSeries: Boolean,
    ): SaveDraftResult {
        saves += SavedBody(
            title, blocks, primaryCategory, topicTags, language, visibility,
            coverImageUrl, coverImageCredit, coverImageAlt, seriesId, keywords,
            clearCover, clearSeries,
        )
        return save
    }

    override suspend fun series(): SeriesListResult = series

    override suspend fun createSeries(title: String): CreateSeriesResult {
        seriesCreated += title
        return createSeries
    }

    override suspend fun publish(id: String, visibility: String?): PublishResult = publish

    override suspend fun deleteDraft(id: String): DeleteDraftResult = delete

    override suspend fun uploadImage(
        articleId: String,
        title: String,
        bytes: ByteArray,
        filename: String,
        mimeType: String,
    ): ImageUploadResult = upload
}

class FakeVerificationSource(
    var categories: CategoriesResult = CategoriesResult.Found(emptyList()),
    var document: DocumentResult = DocumentResult.Uploaded("doc-1"),
    var apply: ApplyResult = ApplyResult.Submitted("app-1"),
) : VerificationSource {
    var applied: Triple<String, String, List<String>>? = null

    override suspend fun categories(): CategoriesResult = categories

    override suspend fun uploadDocument(
        bytes: ByteArray,
        filename: String,
        mimeType: String,
    ): DocumentResult = document

    override suspend fun apply(
        category: String,
        notes: String,
        documentIds: List<String>,
    ): ApplyResult {
        applied = Triple(category, notes, documentIds)
        return apply
    }
}

class FakeDiscoverySource(private val taxonomy: TaxonomyDto) : DiscoverySource {
    override suspend fun search(query: String): SearchResult = SearchResult.Failed("unused")
    override suspend fun taxonomy(): TaxonomyResult = TaxonomyResult.Found(taxonomy)
    override suspend fun hub(kind: String, slug: String, page: Int): HubResult = HubResult.NotFound
}
