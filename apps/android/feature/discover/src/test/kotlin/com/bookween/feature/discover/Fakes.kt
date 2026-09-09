package com.bookween.feature.discover

import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.model.WriterResultDto
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.HubResult
import com.bookween.core.network.SearchResult
import com.bookween.core.network.TaxonomyResult

/**
 * A discovery source that answers nothing.
 *
 * Tests override the ONE method they are about. The others returning a failure
 * rather than an empty success is deliberate: a test that accidentally reads
 * the wrong endpoint gets an empty screen it has to explain, instead of a
 * plausible-looking pass.
 */
abstract class FakeDiscoverySource : DiscoverySource {
    override suspend fun search(query: String): SearchResult = SearchResult.Failed("not stubbed")
    override suspend fun taxonomy(): TaxonomyResult = TaxonomyResult.Failed("not stubbed")
    override suspend fun hub(kind: String, slug: String, page: Int): HubResult = HubResult.Failed("not stubbed")
}

fun preview(id: String, title: String) = PostPreviewDto(
    id = id,
    slug = id,
    title = title,
    excerpt = null,
    topic = null,
    thumbnailUrl = null,
    authorName = "আরিয়ান খান",
    authorImage = null,
    authorBadgeSlug = null,
    readMinutes = 4,
    publishedAt = "2026-08-26T09:00:00.000Z",
    publishedShort = "26 Aug 2026",
    views = 0,
    likes = 0,
    comments = 0,
    membersOnly = false,
)

fun entry(slug: String, label: String) = TaxonomyEntryDto(slug = slug, label = label)

fun writer(
    id: String,
    name: String,
    code: String? = id,
    articles: Int = 3,
    followers: Int = 12,
    bio: String = "Writes about rivers.",
    isFollowing: Boolean = false,
    badgeSlug: String? = "author",
) = WriterResultDto(
    id = id,
    name = name,
    code = code,
    image = null,
    badgeSlug = badgeSlug,
    followers = followers,
    articles = articles,
    bio = bio,
    isFollowing = isFollowing,
    initials = name.take(1),
    colour = "avatar-3",
)
