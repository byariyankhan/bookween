package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenChip
import com.bookween.core.design.BookweenField
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.design.TapTarget
import com.bookween.core.model.Languages
import com.bookween.core.model.PublishRules
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.SeriesOptionDto
import com.bookween.tokens.BookweenPalette

/**
 * The editor's own Publish Settings block.
 *
 * On the site this is a sidebar at 1440 and up and a two-column grid below
 * it; on a phone it is one column, which is all a phone has room for. The
 * heading ("Publish Settings" / "Everything needed to publish this article.")
 * is desktop-only on the site and so is absent here.
 *
 * The ORDER is the site's own reading order on a phone. Its grid places
 * Visibility and Language on the first line and Category and Topics on the
 * second (`order-1` … `order-4`), then Series and Keywords across the full
 * width, then the cover. Read down a single column, that is this list — so a
 * writer who moves between the two finds the fields where they left them.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun PublishSettingsBlock(
    doc: EditorDoc,
    categories: List<TaxonomyEntryDto>,
    topics: List<TaxonomyEntryDto>,
    menu: MetaKey?,
    onMenu: (MetaKey) -> Unit,
    onChange: (EditorDoc) -> Unit,
    onPickCover: () -> Unit,
    seriesOptions: List<SeriesOptionDto> = emptyList(),
    canPublishMembersOnly: Boolean = true,
    creatingSeries: Boolean = false,
    seriesError: String? = null,
    onCreateSeries: (String) -> Unit = {},
) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        MetaSelect(
            label = "Visibility",
            value = if (doc.visibility == "members") "Members only" else "Public",
            placeholder = "Public",
            open = menu == MetaKey.VISIBILITY,
            onToggle = { onMenu(MetaKey.VISIBILITY) },
        ) {
            OptionRow(
                label = "Public",
                detail = "Anyone can read it.",
                selected = doc.visibility != "members",
                onClick = { onChange(doc.copy(visibility = "public")); onMenu(MetaKey.VISIBILITY) },
                tag = WriteTags.option("public"),
            )
            OptionRow(
                label = "Members only",
                // Offered and refused WITH THE REASON rather than hidden, which
                // is the site's own choice here: publishing re-checks that the
                // writer's membership is open, so a writer who could pick this
                // and only learn at publish that it was never possible is being
                // told too late. A control that vanishes reads as "this product
                // can't do that".
                detail = if (canPublishMembersOnly) "Only your paying members can read the full article."
                else "Set a monthly membership price on your profile first.",
                enabled = canPublishMembersOnly,
                selected = doc.visibility == "members",
                onClick = { onChange(doc.copy(visibility = "members")); onMenu(MetaKey.VISIBILITY) },
                tag = WriteTags.option("members"),
            )
        }

        MetaSelect(
            label = "Language",
            value = Languages.label(doc.language).orEmpty(),
            placeholder = "Select language",
            open = menu == MetaKey.LANGUAGE,
            onToggle = { onMenu(MetaKey.LANGUAGE) },
        ) {
            for ((id, label) in Languages.ALL) {
                OptionRow(
                    label = label,
                    selected = id == doc.language,
                    onClick = { onChange(doc.copy(language = id)); onMenu(MetaKey.LANGUAGE) },
                    tag = WriteTags.option(id),
                )
            }
        }

        MetaSelect(
            label = "Category",
            value = categories.firstOrNull { it.slug == doc.primaryCategory }?.label.orEmpty(),
            placeholder = "Select category",
            open = menu == MetaKey.CATEGORY,
            onToggle = { onMenu(MetaKey.CATEGORY) },
        ) {
            for (category in categories) {
                OptionRow(
                    label = category.label,
                    selected = category.slug == doc.primaryCategory,
                    onClick = {
                        // The topics belong to the category, so changing it
                        // drops the ones that no longer apply. The server does
                        // this anyway — `topicTags` is filtered to active
                        // topics of the primary on every save — and a chip
                        // that vanishes on the next reload is worse than one
                        // that goes when you change the thing it depended on.
                        val keep = doc.topicTags.filter { slug ->
                            topics.any { it.slug == slug && it.primary == category.slug }
                        }
                        onChange(doc.copy(primaryCategory = category.slug, topicTags = keep))
                        onMenu(MetaKey.CATEGORY)
                    },
                    tag = WriteTags.option(category.slug),
                )
            }
        }

        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            FieldLabel("Topics (${doc.topicTags.size}/${PublishRules.MAX_TOPIC_TAGS})")
            val available = topics.filter { it.primary == doc.primaryCategory }
            if (doc.primaryCategory == null) {
                BookweenLabel(
                    "Choose a category first — topics belong to the category.",
                    12,
                    BookweenPalette.textMuted,
                    lineHeight = 18,
                )
            } else {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (topic in available) {
                        val selected = topic.slug in doc.topicTags
                        BookweenChip(
                            label = topic.label,
                            selected = selected,
                            // A sixth topic is dropped by the server without a
                            // word, so the sixth chip is simply not selectable
                            // rather than selectable and then silently lost.
                            enabled = selected || doc.topicTags.size < PublishRules.MAX_TOPIC_TAGS,
                            onClick = {
                                val next =
                                    if (selected) doc.topicTags - topic.slug
                                    else doc.topicTags + topic.slug
                                onChange(doc.copy(topicTags = next))
                            },
                            tag = WriteTags.option(topic.slug),
                        )
                    }
                }
            }
        }

        SeriesField(
            doc = doc,
            options = seriesOptions,
            open = menu == MetaKey.SERIES,
            creating = creatingSeries,
            error = seriesError,
            onToggle = { onMenu(MetaKey.SERIES) },
            onChange = onChange,
            onCreate = onCreateSeries,
        )

        KeywordsField(doc = doc, onChange = onChange)

        CoverImageField(doc = doc, onChange = onChange, onPick = onPickCover)
    }
}

internal enum class MetaKey { VISIBILITY, CATEGORY, LANGUAGE, SERIES }

@Composable
private fun MetaSelect(
    label: String,
    value: String,
    placeholder: String,
    open: Boolean,
    onToggle: () -> Unit,
    options: @Composable () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        FieldLabel(label)
        BookweenSelect(
            value = value,
            placeholder = placeholder,
            expanded = open,
            onToggle = onToggle,
            options = options,
        )
    }
}

/**
 * The optional series picker, and its inline "New series".
 *
 * `/api/series` is POST-only, which is why this field was missing here for as
 * long as it was: nothing could list the writer's series. `/api/v1/me/series`
 * lists them now, so the field the site draws on a phone is drawn here.
 *
 * Creating one goes through the endpoint the site's own inline create uses,
 * and it happens IMMEDIATELY rather than at save time — the draft has to carry
 * a real id, and an id invented here would be refused by the draft route,
 * which checks the series belongs to the caller before it stores it.
 */
@Composable
private fun SeriesField(
    doc: EditorDoc,
    options: List<SeriesOptionDto>,
    open: Boolean,
    creating: Boolean,
    error: String?,
    onToggle: () -> Unit,
    onChange: (EditorDoc) -> Unit,
    onCreate: (String) -> Unit,
) {
    var naming by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf("") }

    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.testTag(WriteTags.EDITOR_SERIES),
    ) {
        FieldLabel("Series (optional)")
        BookweenSelect(
            value = options.firstOrNull { it.id == doc.seriesId }?.title.orEmpty(),
            placeholder = "No series",
            expanded = open,
            onToggle = onToggle,
        ) {
            OptionRow(
                label = "No series",
                selected = doc.seriesId == null,
                onClick = { onChange(doc.copy(seriesId = null)); onToggle() },
                tag = WriteTags.option("no-series"),
            )
            for (option in options) {
                OptionRow(
                    label = option.title,
                    selected = option.id == doc.seriesId,
                    onClick = { onChange(doc.copy(seriesId = option.id)); onToggle() },
                    tag = WriteTags.option(option.id),
                )
            }
            if (naming) {
                Column(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                ) {
                    BookweenField(
                        label = "",
                        value = title,
                        onValueChange = { title = it.take(PublishRules.MAX_SERIES_TITLE_LENGTH) },
                        placeholder = "Series name",
                        tag = WriteTags.EDITOR_SERIES_NAME,
                    )
                    if (error != null) {
                        BookweenLabel(
                            error,
                            11,
                            BookweenPalette.error,
                            lineHeight = 16,
                            modifier = Modifier.testTag(WriteTags.EDITOR_SERIES_ERROR),
                        )
                    }
                    PrimaryButton(
                        // "Creating..." with three periods, which is the
                        // string on the site's own button.
                        label = if (creating) "Creating..." else "Create series",
                        enabled = title.isNotBlank() && !creating,
                        onClick = { onCreate(title.trim()) },
                        tag = WriteTags.EDITOR_SERIES_CREATE,
                    )
                }
            } else {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { naming = true }
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                        .testTag(WriteTags.EDITOR_SERIES_NEW),
                ) {
                    BookweenLabel("+ New series", 14, BookweenPalette.accent, FontWeight.W600)
                }
            }
        }
    }

    // A series that has just been created is the one selected, so the form
    // has done its job and closes itself.
    if (naming && options.any { it.id == doc.seriesId }) {
        naming = false
        title = ""
    }
}

/**
 * Up to five keywords, and the promise that leaving them empty is fine.
 *
 * The helper line is the site's, word for word, and it is not decoration: the
 * publish endpoint reads the article and fills these in when the writer left
 * them empty, so a writer who does nothing here loses nothing.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun KeywordsField(doc: EditorDoc, onChange: (EditorDoc) -> Unit) {
    var adding by remember { mutableStateOf(false) }
    var word by remember { mutableStateOf("") }

    fun add() {
        val value = word.trim()
        word = ""
        adding = false
        if (value.isEmpty() || value in doc.keywords ||
            doc.keywords.size >= PublishRules.MAX_KEYWORDS
        ) {
            return
        }
        onChange(doc.copy(keywords = doc.keywords + value))
    }

    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.testTag(WriteTags.EDITOR_KEYWORDS),
    ) {
        FieldLabel("Keywords")
        BookweenLabel(
            "Optional — left empty, we read the article and fill these in on publish.",
            12,
            BookweenPalette.textMuted,
            lineHeight = 18,
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for (keyword in doc.keywords) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(percent = 50))
                        .background(BookweenPalette.input)
                        .padding(start = 14.dp, end = 6.dp, top = 8.dp, bottom = 8.dp)
                        .testTag(WriteTags.keyword(keyword)),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    BookweenLabel(keyword, 13, BookweenPalette.text, FontWeight.W500)
                    TapTarget(
                        onClick = { onChange(doc.copy(keywords = doc.keywords - keyword)) },
                        size = 24.dp,
                    ) {
                        BookweenLabel(
                            "×",
                            14,
                            BookweenPalette.textMuted,
                            FontWeight.W700,
                            modifier = Modifier.semantics { contentDescription = "Remove $keyword" },
                        )
                    }
                }
            }
            if (adding) {
                BookweenField(
                    label = "",
                    value = word,
                    onValueChange = { word = it },
                    placeholder = "Keyword",
                    modifier = Modifier.width(150.dp),
                    tag = WriteTags.EDITOR_KEYWORD_INPUT,
                )
                // The site commits a keyword on Enter or on blur, neither of
                // which a Compose field reports without taking over its whole
                // keyboard contract. A visible Add is the same promise made
                // out loud, and it is the only way to finish the word here.
                TapTarget(onClick = { add() }, size = 36.dp, tag = WriteTags.EDITOR_KEYWORD_ADD) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(BookweenPalette.accent)
                            .semantics { contentDescription = "Add keyword" },
                        contentAlignment = Alignment.Center,
                    ) { BookweenLabel("+", 16, BookweenPalette.accentContrast, FontWeight.W700) }
                }
            } else if (doc.keywords.size < PublishRules.MAX_KEYWORDS) {
                TapTarget(
                    onClick = { adding = true },
                    size = 36.dp,
                    tag = WriteTags.EDITOR_KEYWORD_ADD,
                ) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(BookweenPalette.input)
                            .semantics { contentDescription = "Add keyword" },
                        contentAlignment = Alignment.Center,
                    ) { BookweenLabel("+", 16, BookweenPalette.textMuted, FontWeight.W700) }
                }
            }
        }
    }
}

/**
 * The cover, its credit and its alt text.
 *
 * One string is deliberately not the site's: the empty state says "Add a
 * cover image" where the web says "Add or drop a cover image". There is
 * nothing to drop onto a phone — the sentence would be naming a gesture the
 * platform does not offer.
 */
@Composable
private fun CoverImageField(doc: EditorDoc, onChange: (EditorDoc) -> Unit, onPick: () -> Unit) {
    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.testTag(WriteTags.EDITOR_COVER),
    ) {
        FieldLabel("Cover Image")
        val url = doc.coverImageUrl
        if (url == null) {
            DashedBox(onClick = onPick) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    BookweenLabel("Add a cover image", 13, BookweenPalette.text, FontWeight.W600)
                    BookweenLabel("16:9 · 1600×900 recommended", 11, BookweenPalette.textFaint)
                }
            }
        } else {
            Box {
                AsyncImage(
                    model = url,
                    contentDescription = doc.coverImageAlt,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(16f / 9f)
                        .clip(RoundedCornerShape(BookweenForms.ControlRadius)),
                )
                TapTarget(
                    onClick = {
                        // Clearing the cover clears its credit and its alt with
                        // it. Leaving an alt behind describing a picture that
                        // is gone is how a published article ends up with a
                        // caption for nothing.
                        onChange(
                            doc.copy(
                                coverImageUrl = null,
                                coverImageCredit = null,
                                coverImageAlt = null,
                            ),
                        )
                    },
                    size = 32.dp,
                    modifier = Modifier.align(Alignment.TopEnd).padding(4.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .clip(CircleShape)
                            .background(BookweenPalette.canvas),
                        contentAlignment = Alignment.Center,
                    ) { BookweenLabel("×", 14, BookweenPalette.text, FontWeight.W700) }
                }
            }

            BookweenField(
                label = "",
                value = doc.coverImageCredit.orEmpty(),
                onValueChange = {
                    onChange(
                        doc.copy(
                            coverImageCredit = it
                                .take(PublishRules.MAX_COVER_CREDIT_LENGTH)
                                .ifBlank { null },
                        ),
                    )
                },
                placeholder = "Image credit (optional)",
            )

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                FieldLabel("Alt text")
                BookweenTextArea(
                    value = doc.coverImageAlt.orEmpty(),
                    onValueChange = { onChange(doc.copy(coverImageAlt = it.ifBlank { null })) },
                    placeholder = "Describe the image for a reader who can't see it",
                    minHeight = 72.dp,
                    maxLength = PublishRules.MAX_COVER_ALT_LENGTH,
                )
            }
        }
    }
}

/** "Link URL" — the sheet behind the toolbar's link button. */
@Composable
internal fun LinkSheet(initial: String, onDismiss: () -> Unit, onApply: (String) -> Unit) {
    var href by remember { mutableStateOf(initial) }
    BookweenBottomSheet(
        onDismiss = onDismiss,
        scrimLabel = "Close link editor",
        tag = WriteTags.EDITOR_LINK_SHEET,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            BookweenLabel("Link URL", 18, BookweenPalette.text, FontWeight.W700)
            BookweenField(
                label = "",
                value = href,
                onValueChange = { href = it },
                placeholder = "https://",
                keyboardType = androidx.compose.ui.text.input.KeyboardType.Uri,
            )
            PrimaryButton(
                label = "Apply",
                enabled = href.isNotBlank(),
                onClick = { onApply(href.trim()) },
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }
}

/** The ALT button's sheet, with the site's own prompt. */
@Composable
internal fun AltSheet(initial: String, onDismiss: () -> Unit, onApply: (String) -> Unit) {
    var alt by remember { mutableStateOf(initial) }
    BookweenBottomSheet(
        onDismiss = onDismiss,
        scrimLabel = "Close image description",
        tag = WriteTags.EDITOR_ALT_SHEET,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            BookweenLabel("Alt text", 18, BookweenPalette.text, FontWeight.W700)
            BookweenTextArea(
                value = alt,
                onValueChange = { alt = it },
                placeholder = "Describe this image for readers who can't see it. " +
                    "What would they need to know?",
                minHeight = 96.dp,
                maxLength = PublishRules.MAX_COVER_ALT_LENGTH,
            )
            PrimaryButton(
                label = "Apply",
                onClick = { onApply(alt.trim()) },
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }
}
