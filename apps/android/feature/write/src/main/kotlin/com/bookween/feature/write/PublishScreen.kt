package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenChip
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.Languages
import com.bookween.core.model.PublishIssue
import com.bookween.core.model.PublishRules
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.SeriesOptionDto
import com.bookween.tokens.BookweenPalette

/**
 * The steps of `/write/[id]/publish`.
 *
 * On the site these are `?step=` values on one route rather than routes of
 * their own; here they are one screen's state, which is the same thing said
 * in Android.
 */
enum class PublishStep {
    SETTINGS, VISIBILITY, CATEGORY, TOPICS, LANGUAGE, SERIES, COVER, CONFIRM, ISSUES, DONE
}

/**
 * Publish Settings, and everything behind it.
 *
 * The rule this screen exists to keep: it lists the problems and the endpoint
 * refuses on them, and they cannot disagree — both read the same rule set. So
 * the issues shown before pressing Publish come from [PublishRules], and the
 * issues shown after a refusal come from the SERVER's own `issues[]`, rendered
 * verbatim. When the two differ, the server is right and its list is what a
 * writer sees.
 */
@Composable
fun PublishScreen(
    step: PublishStep,
    doc: EditorDoc,
    issues: List<PublishIssue>,
    modifier: Modifier = Modifier,
    categories: List<TaxonomyEntryDto> = emptyList(),
    topics: List<TaxonomyEntryDto> = emptyList(),
    seriesOptions: List<SeriesOptionDto> = emptyList(),
    saving: Boolean = false,
    publishing: Boolean = false,
    serverError: String? = null,
    publishedSlug: String? = null,
    siteUrl: String = "https://bookween.com",
    onStep: (PublishStep) -> Unit = {},
    onBack: () -> Unit = {},
    onChange: (EditorDoc) -> Unit = {},
    onPublish: () -> Unit = {},
    onEditor: () -> Unit = {},
    onPreview: () -> Unit = {},
    onViewArticle: () -> Unit = {},
    onWriteAnother: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(WriteTags.PUBLISH),
    ) {
        WriteHeader(
            title = headingOf(step),
            backLabel = "Back",
            onBack = { if (step == PublishStep.SETTINGS) onBack() else onStep(PublishStep.SETTINGS) },
            backTag = WriteTags.PUBLISH_BACK,
            trailing = {
                // "Saving…" appears only while a draft save is actually in
                // flight, which is the one thing this header ever says.
                if (saving) {
                    BookweenLabel(
                        "Saving…",
                        12,
                        BookweenPalette.textMuted,
                        modifier = Modifier.padding(end = 16.dp),
                    )
                }
            },
        )

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            subtitleOf(step)?.let { BookweenLabel(it, 14, BookweenPalette.textMuted, lineHeight = 21) }

            when (step) {
                PublishStep.SETTINGS ->
                    SettingsRows(doc, issues, categories, topics, seriesOptions, onStep)
                PublishStep.VISIBILITY -> VisibilityStep(doc, onChange)
                PublishStep.CATEGORY -> CategoryStep(doc, categories, topics, onChange)
                PublishStep.TOPICS -> TopicsStep(doc, topics, onChange)
                PublishStep.LANGUAGE -> LanguageStep(doc, onChange)
                PublishStep.SERIES -> SeriesStep(doc, seriesOptions, onChange)
                PublishStep.COVER -> CoverStep(doc, onChange)
                PublishStep.CONFIRM -> ConfirmStep(doc, categories, topics, seriesOptions)
                PublishStep.ISSUES -> IssuesStep(issues, serverError)
                PublishStep.DONE -> DoneStep(publishedSlug, siteUrl)
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 16.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            when (step) {
                PublishStep.SETTINGS -> {
                    PrimaryButton("Preview Article", onPreview, tag = WriteTags.PUBLISH_PREVIEW)
                    OutlineButton(
                        label = "Continue to Publish",
                        onClick = {
                            onStep(if (issues.isEmpty()) PublishStep.CONFIRM else PublishStep.ISSUES)
                        },
                        modifier = Modifier.fillMaxWidth(),
                        tag = WriteTags.PUBLISH_CONTINUE,
                    )
                }
                PublishStep.CONFIRM -> {
                    PrimaryButton(
                        // "Update Article" when the article is already live,
                        // which this screen CAN hold now that the draft read
                        // no longer refuses a published row. See EditorDoc.
                        label = if (doc.isPublished) "Update Article" else "Publish Article",
                        busyLabel = "Publishing…",
                        busy = publishing,
                        onClick = onPublish,
                        tag = WriteTags.PUBLISH_CONFIRM,
                    )
                    OutlineButton(
                        label = "Keep as Draft",
                        onClick = onEditor,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                PublishStep.ISSUES -> {
                    PrimaryButton("Return to Editor", onEditor)
                    if (serverError != null) {
                        OutlineButton(
                            label = if (publishing) "Retrying…" else "Retry publishing",
                            onClick = onPublish,
                            enabled = !publishing,
                            modifier = Modifier.fillMaxWidth(),
                            tag = WriteTags.PUBLISH_RETRY,
                        )
                    }
                }
                PublishStep.DONE -> {
                    PrimaryButton("View Article", onViewArticle)
                    OutlineButton(
                        label = "Write Another",
                        onClick = onWriteAnother,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                else -> PrimaryButton(saveLabelOf(step), { onStep(PublishStep.SETTINGS) })
            }
        }
    }
}

@Composable
private fun SettingsRows(
    doc: EditorDoc,
    issues: List<PublishIssue>,
    categories: List<TaxonomyEntryDto>,
    topics: List<TaxonomyEntryDto>,
    seriesOptions: List<SeriesOptionDto>,
    onStep: (PublishStep) -> Unit,
) {
    SettingRow(
        "Visibility",
        if (doc.visibility == "members") "Members only" else "Public",
        accent = true,
        step = "visibility",
    ) { onStep(PublishStep.VISIBILITY) }
    SettingRow(
        "Category",
        categories.firstOrNull { it.slug == doc.primaryCategory }?.label ?: "Not chosen",
        step = "category",
    ) { onStep(PublishStep.CATEGORY) }
    SettingRow(
        "Topics",
        doc.topicTags
            // A slug with no matching topic renders as the raw slug, which is
            // the site's own fallback — better a slug than a blank where a
            // reader's tag used to be.
            .joinToString(" · ") { slug -> topics.firstOrNull { it.slug == slug }?.label ?: slug }
            .ifEmpty { "None chosen" },
        step = "topics",
    ) { onStep(PublishStep.TOPICS) }
    SettingRow(
        "Language",
        Languages.label(doc.language) ?: "Not chosen",
        step = "language",
    ) { onStep(PublishStep.LANGUAGE) }
    SettingRow(
        "Series",
        seriesOptions.firstOrNull { it.id == doc.seriesId }?.title ?: "Not in a series",
        step = "series",
    ) { onStep(PublishStep.SERIES) }
    SettingRow(
        "Cover & alt text",
        when {
            doc.coverImageUrl == null -> "No cover image"
            doc.coverImageAlt.isNullOrBlank() -> "Alt text missing"
            else -> "Ready"
        },
        step = "cover",
    ) { onStep(PublishStep.COVER) }

    if (issues.isNotEmpty()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(BookweenForms.CardRadius))
                .background(BookweenPalette.error.copy(alpha = 0.15f))
                .clickable { onStep(PublishStep.ISSUES) }
                .padding(16.dp)
                .testTag(WriteTags.PUBLISH_BANNER),
        ) {
            BookweenLabel(
                "${issues.size} ${if (issues.size == 1) "item" else "items"} " +
                    "still to fix before publishing",
                13,
                BookweenPalette.error,
                FontWeight.W600,
            )
        }
    }
}

@Composable
private fun SettingRow(
    label: String,
    value: String,
    step: String,
    accent: Boolean = false,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .background(BookweenPalette.card)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp)
            .testTag(WriteTags.row(step)),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        BookweenLabel(label, 14, BookweenPalette.text, FontWeight.W600, modifier = Modifier.weight(1f))
        BookweenLabel(
            value,
            13,
            if (accent) BookweenPalette.accentBright else BookweenPalette.textMuted,
        )
        BookweenLabel(
            "›",
            16,
            BookweenPalette.textMuted,
            FontWeight.W600,
            modifier = Modifier.padding(start = 8.dp),
        )
    }
}

@Composable
private fun VisibilityStep(doc: EditorDoc, onChange: (EditorDoc) -> Unit) {
    OptionRow(
        label = "Public",
        detail = "Anyone can read it. It can appear in feeds, search and your writer profile.",
        selected = doc.visibility != "members",
        onClick = { onChange(doc.copy(visibility = "public")) },
        tag = WriteTags.option("public"),
    )
    OptionRow(
        label = "Members only",
        detail = "Only readers with an active membership to you can read the full article. " +
            "Everyone else sees the opening and the price.",
        selected = doc.visibility == "members",
        onClick = { onChange(doc.copy(visibility = "members")) },
        tag = WriteTags.option("members"),
    )
    NoteCard {
        BookweenLabel("Visibility is not permanent", 13, BookweenPalette.text, FontWeight.W700)
        BookweenLabel(
            "You can change it later from this screen. The article keeps its URL and its " +
                "publication date either way.",
            12,
            BookweenPalette.textMuted,
            lineHeight = 18,
        )
    }
    // The site disables "Members only" for a writer with no membership price
    // and explains why. There is no endpoint that reports the price, so the
    // option stays enabled here and the PUBLISH endpoint answers instead —
    // its 400 is rendered verbatim on the issues step. Guessing "you have no
    // price" from nothing would be a fabrication.
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun CategoryStep(
    doc: EditorDoc,
    categories: List<TaxonomyEntryDto>,
    topics: List<TaxonomyEntryDto>,
    onChange: (EditorDoc) -> Unit,
) {
    for (category in categories) {
        OptionRow(
            label = category.label,
            selected = category.slug == doc.primaryCategory,
            onClick = {
                val keep = doc.topicTags.filter { slug ->
                    topics.any { it.slug == slug && it.primary == category.slug }
                }
                onChange(doc.copy(primaryCategory = category.slug, topicTags = keep))
            },
            tag = WriteTags.option(category.slug),
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TopicsStep(doc: EditorDoc, topics: List<TaxonomyEntryDto>, onChange: (EditorDoc) -> Unit) {
    if (doc.primaryCategory == null) {
        NoteCard {
            BookweenLabel(
                "Choose a category first — topics belong to one.",
                13,
                BookweenPalette.textMuted,
                lineHeight = 19,
            )
        }
        return
    }
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        for (topic in topics.filter { it.primary == doc.primaryCategory }) {
            val selected = topic.slug in doc.topicTags
            BookweenChip(
                label = topic.label,
                selected = selected,
                enabled = selected || doc.topicTags.size < PublishRules.MAX_TOPIC_TAGS,
                onClick = {
                    onChange(
                        doc.copy(
                            topicTags = if (selected) doc.topicTags - topic.slug
                            else doc.topicTags + topic.slug,
                        ),
                    )
                },
                tag = WriteTags.option(topic.slug),
            )
        }
    }
}

@Composable
private fun LanguageStep(doc: EditorDoc, onChange: (EditorDoc) -> Unit) {
    for ((id, label) in Languages.ALL) {
        OptionRow(
            label = label,
            selected = id == doc.language,
            onClick = { onChange(doc.copy(language = id)) },
            tag = WriteTags.option(id),
        )
    }
}

/**
 * The series step.
 *
 * There is no "New series" here and there is none on the site either: the
 * empty state sends the writer to the editor's field, which is where one is
 * made. Two places to create the same thing is two places to get it wrong.
 */
@Composable
private fun SeriesStep(
    doc: EditorDoc,
    options: List<SeriesOptionDto>,
    onChange: (EditorDoc) -> Unit,
) {
    OptionRow(
        label = "No series",
        selected = doc.seriesId == null,
        onClick = { onChange(doc.copy(seriesId = null)) },
        tag = WriteTags.option("no-series"),
    )
    for (option in options) {
        OptionRow(
            label = option.title,
            selected = option.id == doc.seriesId,
            onClick = { onChange(doc.copy(seriesId = option.id)) },
            tag = WriteTags.option(option.id),
        )
    }
    if (options.isEmpty()) {
        BookweenLabel(
            "You have no series yet. Create one from the editor's Series field.",
            12,
            BookweenPalette.textMuted,
            lineHeight = 18,
        )
    }
}

@Composable
private fun CoverStep(doc: EditorDoc, onChange: (EditorDoc) -> Unit) {
    val url = doc.coverImageUrl
    if (url == null) {
        NoteCard {
            BookweenLabel(
                "This article has no cover image. Add one from the editor if you want it to " +
                    "carry a picture into the feed.",
                13,
                BookweenPalette.textMuted,
                lineHeight = 19,
            )
        }
        return
    }
    AsyncImage(
        model = url,
        contentDescription = doc.coverImageAlt.orEmpty(),
        contentScale = ContentScale.Crop,
        modifier = Modifier
            .fillMaxWidth()
            .aspectRatio(16f / 9f)
            .clip(RoundedCornerShape(BookweenForms.ControlRadius)),
    )
    FieldLabel("Alt text")
    BookweenTextArea(
        value = doc.coverImageAlt.orEmpty(),
        onValueChange = { onChange(doc.copy(coverImageAlt = it.ifBlank { null })) },
        placeholder = "Describe what the picture shows…",
        minHeight = 96.dp,
        maxLength = PublishRules.MAX_COVER_ALT_LENGTH,
    )
    BookweenLabel(
        "${doc.coverImageAlt.orEmpty().length}/${PublishRules.MAX_COVER_ALT_LENGTH}",
        12,
        BookweenPalette.textFaint,
        modifier = Modifier.fillMaxWidth(),
        align = TextAlign.End,
    )
}

@Composable
private fun ConfirmStep(
    doc: EditorDoc,
    categories: List<TaxonomyEntryDto>,
    topics: List<TaxonomyEntryDto>,
    seriesOptions: List<SeriesOptionDto>,
) {
    NoteCard {
        BookweenLabel(
            doc.title.ifBlank { "Untitled draft" },
            18,
            BookweenPalette.text,
            FontWeight.W700,
            lineHeight = 25,
        )
    }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        DefinitionRow("Visibility", if (doc.visibility == "members") "Members only" else "Public")
        DefinitionRow("Category", categories.firstOrNull { it.slug == doc.primaryCategory }?.label ?: "—")
        DefinitionRow(
            "Topics",
            doc.topicTags
                .joinToString(" · ") { slug -> topics.firstOrNull { it.slug == slug }?.label ?: slug }
                .ifEmpty { "—" },
        )
        DefinitionRow("Language", Languages.label(doc.language) ?: "—")
        DefinitionRow(
            "Series",
            seriesOptions.firstOrNull { it.id == doc.seriesId }?.title ?: "—",
        )
    }
    NoteCard(
        fill = BookweenPalette.accent.copy(alpha = 0.12f),
        border = BookweenPalette.accent.copy(alpha = 0.4f),
    ) {
        BookweenLabel(
            "Publishing is a permanent public action",
            13,
            BookweenPalette.text,
            FontWeight.W700,
        )
        BookweenLabel(
            "You can edit the article later, but publication date and engagement history " +
                "remain attached to it.",
            12,
            BookweenPalette.textMuted,
            lineHeight = 18,
        )
    }
}

@Composable
private fun DefinitionRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
        BookweenLabel(label, 13, BookweenPalette.textMuted, modifier = Modifier.weight(1f))
        BookweenLabel(value, 13, BookweenPalette.text, FontWeight.W600, modifier = Modifier.weight(2f))
    }
}

/**
 * The issues list — rendered from whatever list it was handed.
 *
 * When the server refused, that list is the server's `issues[]` array, word
 * for word. It is returned "so the screen can render the list even when a
 * writer reaches the endpoint some other way", and an app that summarised it
 * into "something is wrong" would throw away the only actionable thing in the
 * reply.
 */
@Composable
private fun IssuesStep(issues: List<PublishIssue>, serverError: String?) {
    Column(
        verticalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.testTag(WriteTags.PUBLISH_ISSUES),
    ) {
        if (issues.isEmpty() && serverError == null) {
            NoteCard { BookweenLabel("Nothing left to fix.", 13, BookweenPalette.textMuted) }
        }
        for (issue in issues) {
            NoteCard(
                fill = BookweenPalette.error.copy(alpha = 0.12f),
                border = BookweenPalette.error.copy(alpha = 0.4f),
            ) {
                Row(verticalAlignment = Alignment.Top) {
                    BookweenLabel(
                        "!",
                        14,
                        BookweenPalette.error,
                        FontWeight.W700,
                        modifier = Modifier.padding(end = 10.dp),
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        BookweenLabel(issue.title, 13, BookweenPalette.error, FontWeight.W600)
                        BookweenLabel(issue.detail, 12, BookweenPalette.textMuted, lineHeight = 18)
                    }
                }
            }
        }
        if (serverError != null) {
            NoteCard {
                BookweenLabel("Couldn't publish right now", 13, BookweenPalette.text, FontWeight.W700)
                BookweenLabel(
                    "Your draft is still saved. Check your connection and try again.",
                    12,
                    BookweenPalette.textMuted,
                    lineHeight = 18,
                )
                // The server's own sentence, under the standard one. It is
                // where "Turn on membership before publishing members-only"
                // arrives, and that is not a connection problem.
                BookweenLabel(serverError, 12, BookweenPalette.error, lineHeight = 18)
            }
        }
    }
}

@Composable
private fun DoneStep(publishedSlug: String?, siteUrl: String) {
    Column(
        modifier = Modifier.fillMaxWidth().testTag(WriteTags.PUBLISH_DONE),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Box(
            modifier = Modifier.size(88.dp).clip(CircleShape).background(BookweenPalette.accent),
            contentAlignment = Alignment.Center,
        ) { BookweenLabel("✓", 34, BookweenPalette.accentContrast, FontWeight.W700) }
        BookweenLabel("Your article is live", 20, BookweenPalette.text, FontWeight.W700)
        BookweenLabel(
            "It can now appear in feeds, search and your writer profile according to its " +
                "visibility settings.",
            14,
            BookweenPalette.textMuted,
            lineHeight = 21,
            align = TextAlign.Center,
        )
        if (publishedSlug != null) {
            NoteCard {
                FieldLabel("Article URL")
                BookweenLabel(
                    "$siteUrl/article/$publishedSlug",
                    12,
                    BookweenPalette.accentBright,
                    lineHeight = 18,
                )
            }
        }
    }
}

private fun headingOf(step: PublishStep) = when (step) {
    PublishStep.SETTINGS -> "Publish Settings"
    PublishStep.VISIBILITY -> "Visibility & Access"
    PublishStep.CATEGORY -> "Category"
    PublishStep.TOPICS -> "Topics"
    PublishStep.LANGUAGE -> "Article Language"
    PublishStep.SERIES -> "Series"
    PublishStep.COVER -> "Cover & Alt Text"
    PublishStep.CONFIRM -> "Ready to Publish"
    PublishStep.ISSUES -> "Publish Issues"
    PublishStep.DONE -> "Published"
}

private fun subtitleOf(step: PublishStep) = when (step) {
    PublishStep.SETTINGS -> "Review how this article will appear before publishing."
    PublishStep.VISIBILITY -> "Who can read this article once it is published."
    PublishStep.CATEGORY -> "One category. It decides where the article sits on the site."
    PublishStep.TOPICS -> "Topics help readers discover the article. Choose at least one."
    PublishStep.LANGUAGE ->
        "The language the article is written in. Readers only see articles in the languages " +
            "they read."
    PublishStep.SERIES -> "Optional. A series reads in publish order, like a playlist."
    PublishStep.COVER -> "Alt text is what a reader who cannot see the picture is told instead."
    PublishStep.ISSUES -> "Fix the required items below before this article can be published."
    PublishStep.CONFIRM, PublishStep.DONE -> null
}

private fun saveLabelOf(step: PublishStep) = when (step) {
    PublishStep.VISIBILITY -> "Save Visibility"
    PublishStep.CATEGORY -> "Save Category"
    PublishStep.TOPICS -> "Save Topics"
    PublishStep.LANGUAGE -> "Save Language"
    PublishStep.SERIES -> "Save Series"
    PublishStep.COVER -> "Save Cover"
    else -> "Save"
}
