package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import com.bookween.tokens.BookweenPalette

/**
 * The editor's own Publish Settings block.
 *
 * On the site this is a sidebar at 1440 and up and a two-column grid below
 * it; on a phone it is one column, which is all a phone has room for. The
 * heading ("Publish Settings" / "Everything needed to publish this article.")
 * is desktop-only on the site and so is absent here.
 *
 * Series and Keywords are not here, for the reasons written on [EditorDoc].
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
                detail = "Only your paying members can read the full article.",
                selected = doc.visibility == "members",
                onClick = { onChange(doc.copy(visibility = "members")); onMenu(MetaKey.VISIBILITY) },
                tag = WriteTags.option("members"),
            )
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

        CoverImageField(doc = doc, onChange = onChange, onPick = onPickCover)
    }
}

internal enum class MetaKey { VISIBILITY, CATEGORY, LANGUAGE }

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
