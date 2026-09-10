package com.bookween.feature.write

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenField
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.design.TapTarget
import com.bookween.core.model.Languages
import com.bookween.core.model.PublishRules
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.SeriesOptionDto
import com.bookween.tokens.BookweenColorsUsed
import com.bookween.tokens.BookweenPalette

/**
 * The editor's metadata block, in the shape the site's phone editor draws it.
 *
 * It was a stack of full-width bordered selects with sentence-case labels.
 * The site draws something else and the founder photographed the difference
 * on 2026-09-10: an UPPERCASE label over a small PILL, two fields to a line —
 * Visibility beside Language, Category beside Topics — then Series and
 * Keywords across the width, then the cover. A picked value tints its pill
 * with the accent; an unpicked one is grey and says what to pick.
 *
 * The grid is why the pills do not move. Each field is a cell of fixed width,
 * so choosing a long category cannot resize its neighbour or shift a menu
 * that is already open — the reason the site's own comment gives for the grid
 * replacing the wrapping row it used to be.
 *
 * The heading ("Publish Settings" / "Everything needed to publish this
 * article.") is desktop-only on the site, and so is absent here.
 */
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
    // gap-y-5 down the grid, gap-x-4 across it.
    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Box(modifier = Modifier.weight(1f)) {
                VisibilityField(doc, canPublishMembersOnly, menu, onMenu, onChange)
            }
            Box(modifier = Modifier.weight(1f)) {
                LanguageField(doc, menu, onMenu, onChange)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Box(modifier = Modifier.weight(1f)) {
                CategoryField(doc, categories, topics, menu, onMenu, onChange)
            }
            Box(modifier = Modifier.weight(1f)) {
                TopicsField(doc, categories, topics, menu, onMenu, onChange)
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

internal enum class MetaKey { VISIBILITY, CATEGORY, LANGUAGE, TOPICS, SERIES }

/**
 * A field's label: uppercase, tracked, muted — and a tail that is NOT.
 *
 * "TOPICS (0/5)" and "SERIES (optional)" are one label each on the site, with
 * the bracketed half marked `normal-case font-normal`. Two labels drawn side
 * by side is the same sentence said the same way.
 */
@Composable
private fun MetaLabel(label: String, tail: String? = null) {
    Row(verticalAlignment = Alignment.Bottom) {
        BookweenLabel(
            label.uppercase(),
            12,
            BookweenPalette.textMuted,
            FontWeight.W600,
            letterSpacing = 0.05f,
        )
        if (tail != null) {
            BookweenLabel(
                " $tail",
                12,
                BookweenPalette.textMuted,
                FontWeight.W400,
            )
        }
    }
}

/**
 * The control itself: a pill, tinted when it carries an answer.
 *
 * `bg-accent/[0.12] text-accent` when something is chosen, `bg-white/[0.06]
 * text-text-muted` when nothing is — both straight from the site's own
 * classes, through the generated tokens that hold those two values.
 */
@Composable
private fun MetaPill(
    text: String,
    chosen: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tag: String? = null,
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(percent = 50))
            .background(
                if (chosen) BookweenColorsUsed.c1F0F6B57 else BookweenColorsUsed.c0FFFFFFF,
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        BookweenLabel(
            text,
            12,
            if (chosen) BookweenPalette.accent else BookweenPalette.textMuted,
            FontWeight.W500,
            maxLines = 1,
        )
        // The site rotates its right-chevron 90°, so the mark is the same one
        // the rest of the app uses rather than a second arrow glyph.
        BookweenLabel(
            "⌄",
            10,
            if (chosen) BookweenPalette.accent else BookweenPalette.textMuted,
            FontWeight.W700,
        )
    }
}

/**
 * The menu a pill opens.
 *
 * A real overlay rather than a block that pushes the page down: the site's
 * menus are absolutely positioned, and a metadata block that grows by 200
 * pixels the moment a pill is tapped moves the article out from under the
 * writer's thumb.
 *
 * [alignEnd] is the second column, where a left-aligned 240dp menu would run
 * off the right edge of a phone — the site right-aligns those for the same
 * reason and says so.
 */
@Composable
private fun MetaMenu(
    open: Boolean,
    alignEnd: Boolean,
    onDismiss: () -> Unit,
    content: @Composable () -> Unit,
) {
    if (!open) return
    val density = LocalDensity.current
    Popup(
        alignment = if (alignEnd) Alignment.BottomEnd else Alignment.BottomStart,
        offset = IntOffset(0, with(density) { 6.dp.roundToPx() }),
        onDismissRequest = onDismiss,
        properties = PopupProperties(focusable = true),
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 240.dp)
                .heightIn(max = 260.dp)
                .clip(RoundedCornerShape(BookweenForms.CardRadius))
                .background(BookweenPalette.popup)
                .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.CardRadius))
                .verticalScroll(rememberScrollState())
                .padding(vertical = 6.dp),
        ) { content() }
    }
}

/** One line in a [MetaMenu]. The tick is the site's own ✓. */
@Composable
private fun MenuRow(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    enabled: Boolean = true,
    detail: String? = null,
    tag: String? = null,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 44.dp)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            BookweenLabel(
                label,
                14,
                when {
                    !enabled -> BookweenPalette.text.copy(alpha = 0.4f)
                    selected -> BookweenPalette.accent
                    else -> BookweenPalette.text
                },
            )
            if (detail != null) {
                BookweenLabel(detail, 11, BookweenPalette.textMuted, lineHeight = 16)
            }
        }
        if (selected) BookweenLabel("✓", 14, BookweenPalette.accent, FontWeight.W700)
    }
}

@Composable
private fun VisibilityField(
    doc: EditorDoc,
    canPublishMembersOnly: Boolean,
    menu: MetaKey?,
    onMenu: (MetaKey) -> Unit,
    onChange: (EditorDoc) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MetaLabel("Visibility")
        Box {
            // Always tinted: the site's visibility pill has no untinted state,
            // because there is no unanswered one — an article is public until
            // it is not.
            MetaPill(
                text = if (doc.visibility == "members") "Members only" else "Public",
                chosen = true,
                onClick = { onMenu(MetaKey.VISIBILITY) },
                tag = WriteTags.EDITOR_VISIBILITY,
            )
            MetaMenu(menu == MetaKey.VISIBILITY, alignEnd = false, { onMenu(MetaKey.VISIBILITY) }) {
                MenuRow(
                    label = "Public",
                    detail = "Anyone can read it.",
                    selected = doc.visibility != "members",
                    onClick = {
                        onChange(doc.copy(visibility = "public")); onMenu(MetaKey.VISIBILITY)
                    },
                    tag = WriteTags.option("public"),
                )
                MenuRow(
                    label = "Members only",
                    // Offered and refused WITH the reason rather than hidden,
                    // which is the site's own choice: publishing re-checks that
                    // the membership is open, so a writer who could pick this
                    // and only learn at publish is being told too late.
                    detail = if (canPublishMembersOnly) "Only your paying members can read it."
                    else "Set a monthly membership price on your profile first.",
                    enabled = canPublishMembersOnly,
                    selected = doc.visibility == "members",
                    onClick = {
                        onChange(doc.copy(visibility = "members")); onMenu(MetaKey.VISIBILITY)
                    },
                    tag = WriteTags.option("members"),
                )
            }
        }
    }
}

@Composable
private fun LanguageField(
    doc: EditorDoc,
    menu: MetaKey?,
    onMenu: (MetaKey) -> Unit,
    onChange: (EditorDoc) -> Unit,
) {
    val label = Languages.label(doc.language)
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MetaLabel("Language")
        Box(modifier = Modifier.fillMaxWidth()) {
            MetaPill(
                text = label ?: "Select language",
                chosen = label != null,
                onClick = { onMenu(MetaKey.LANGUAGE) },
                tag = WriteTags.EDITOR_LANGUAGE,
            )
            MetaMenu(menu == MetaKey.LANGUAGE, alignEnd = true, { onMenu(MetaKey.LANGUAGE) }) {
                for ((id, name) in Languages.ALL) {
                    MenuRow(
                        label = name,
                        selected = id == doc.language,
                        onClick = { onChange(doc.copy(language = id)); onMenu(MetaKey.LANGUAGE) },
                        tag = WriteTags.option(id),
                    )
                }
            }
        }
    }
}

@Composable
private fun CategoryField(
    doc: EditorDoc,
    categories: List<TaxonomyEntryDto>,
    topics: List<TaxonomyEntryDto>,
    menu: MetaKey?,
    onMenu: (MetaKey) -> Unit,
    onChange: (EditorDoc) -> Unit,
) {
    val label = categories.firstOrNull { it.slug == doc.primaryCategory }?.label
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MetaLabel("Category")
        Box {
            MetaPill(
                text = label ?: "Select category",
                chosen = label != null,
                onClick = { onMenu(MetaKey.CATEGORY) },
                tag = WriteTags.EDITOR_CATEGORY,
            )
            MetaMenu(menu == MetaKey.CATEGORY, alignEnd = false, { onMenu(MetaKey.CATEGORY) }) {
                for (category in categories) {
                    MenuRow(
                        label = category.label,
                        selected = category.slug == doc.primaryCategory,
                        onClick = {
                            // Topics belong to the category, so changing it
                            // drops the ones that no longer apply. The server
                            // does this anyway, and a chip that vanishes on the
                            // next reload is worse than one that goes when you
                            // change the thing it depended on.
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
        }
    }
}

/**
 * Topics: the chosen ones as tinted chips that remove themselves, and one
 * "+ Add topic" pill that opens the category's list.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TopicsField(
    doc: EditorDoc,
    categories: List<TaxonomyEntryDto>,
    topics: List<TaxonomyEntryDto>,
    menu: MetaKey?,
    onMenu: (MetaKey) -> Unit,
    onChange: (EditorDoc) -> Unit,
) {
    fun toggle(slug: String) {
        val next = if (slug in doc.topicTags) doc.topicTags - slug
        else if (doc.topicTags.size < PublishRules.MAX_TOPIC_TAGS) doc.topicTags + slug
        else doc.topicTags
        onChange(doc.copy(topicTags = next))
    }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MetaLabel("Topics", "(${doc.topicTags.size}/${PublishRules.MAX_TOPIC_TAGS})")
        // The menu hangs off the FIELD, not off the "+ Add topic" pill: the
        // pill shares a wrapping row with the chips, so every topic picked
        // would move it, and the menu with it.
        Box(modifier = Modifier.fillMaxWidth()) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (slug in doc.topicTags) {
                    val name = topics.firstOrNull { it.slug == slug }?.label ?: slug
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(percent = 50))
                            .background(BookweenColorsUsed.c1F0F6B57)
                            .clickable { toggle(slug) }
                            .padding(horizontal = 12.dp, vertical = 8.dp)
                            .semantics { contentDescription = "Remove topic $name" }
                            .testTag(WriteTags.topic(slug)),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        BookweenLabel(name, 12, BookweenPalette.accent, FontWeight.W500)
                        BookweenLabel("×", 12, BookweenPalette.accent, FontWeight.W500)
                    }
                }
                MetaPillPlain(
                    text = "+ Add topic",
                    onClick = { onMenu(MetaKey.TOPICS) },
                    tag = WriteTags.EDITOR_TOPICS,
                )
            }
            MetaMenu(menu == MetaKey.TOPICS, alignEnd = true, { onMenu(MetaKey.TOPICS) }) {
                if (doc.primaryCategory == null) {
                    BookweenLabel(
                        "Choose a category first — topics belong to the category.",
                        14,
                        BookweenPalette.textMuted,
                        lineHeight = 20,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
                    )
                } else {
                    val name = categories.firstOrNull { it.slug == doc.primaryCategory }?.label
                        ?: doc.primaryCategory
                    BookweenLabel(
                        "$name TOPICS".uppercase(),
                        10,
                        BookweenPalette.textMuted,
                        FontWeight.W600,
                        letterSpacing = 0.05f,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    )
                    for (topic in topics.filter { it.primary == doc.primaryCategory }) {
                        val selected = topic.slug in doc.topicTags
                        MenuRow(
                            label = topic.label,
                            selected = selected,
                            // A sixth is dropped by the server without a word,
                            // so the sixth row is simply not selectable.
                            enabled = selected || doc.topicTags.size < PublishRules.MAX_TOPIC_TAGS,
                            onClick = { toggle(topic.slug) },
                            tag = WriteTags.option(topic.slug),
                        )
                    }
                }
            }
        }
    }
}

/** A pill with nothing chosen in it — "+ Add topic", "+ New series". */
@Composable
private fun MetaPillPlain(text: String, onClick: () -> Unit, tag: String? = null) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(percent = 50))
            .background(BookweenColorsUsed.c0FFFFFFF)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
    ) {
        BookweenLabel(text, 12, BookweenPalette.textMuted, FontWeight.W500)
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
    val chosen = options.firstOrNull { it.id == doc.seriesId }

    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.testTag(WriteTags.EDITOR_SERIES),
    ) {
        MetaLabel("Series", "(optional)")
        Box {
            MetaPill(
                text = chosen?.title ?: "No series",
                chosen = chosen != null,
                onClick = onToggle,
                tag = WriteTags.EDITOR_SERIES_PILL,
            )
            MetaMenu(open, alignEnd = false, onToggle) {
                MenuRow(
                    label = "No series",
                    selected = doc.seriesId == null,
                    onClick = { onChange(doc.copy(seriesId = null)); onToggle() },
                    tag = WriteTags.option("no-series"),
                )
                for (option in options) {
                    MenuRow(
                        label = option.title,
                        selected = option.id == doc.seriesId,
                        onClick = { onChange(doc.copy(seriesId = option.id)); onToggle() },
                        tag = WriteTags.option(option.id),
                    )
                }
                if (naming) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        BookweenField(
                            label = "",
                            value = title,
                            onValueChange = {
                                title = it.take(PublishRules.MAX_SERIES_TITLE_LENGTH)
                            },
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
                            // "Creating..." with three periods, the string on
                            // the site's own button.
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
                            .padding(horizontal = 12.dp, vertical = 12.dp)
                            .testTag(WriteTags.EDITOR_SERIES_NEW),
                    ) {
                        BookweenLabel("+ New series", 14, BookweenPalette.accent, FontWeight.W600)
                    }
                }
            }
        }
    }

    // A series that has just been created is the one selected, so the form has
    // done its job and closes itself.
    if (naming && options.any { it.id == doc.seriesId }) {
        naming = false
        title = ""
    }
}

/**
 * Up to five keywords.
 *
 * Leaving them empty is still fine — the publish endpoint reads the article
 * and fills them in — but the screen no longer says so in a paragraph.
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
        // The label and the chips, with nothing between them. The line that
        // used to sit here went at the founder's word on 2026-09-10, on the
        // site as well as here, and 06.02 in Figma never had one.
        MetaLabel("Keywords")
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for (keyword in doc.keywords) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(percent = 50))
                        .background(BookweenColorsUsed.c0FFFFFFF)
                        .padding(start = 12.dp, end = 4.dp, top = 6.dp, bottom = 6.dp)
                        .testTag(WriteTags.keyword(keyword)),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    BookweenLabel(keyword, 12, BookweenPalette.text, FontWeight.W500)
                    TapTarget(
                        onClick = { onChange(doc.copy(keywords = doc.keywords - keyword)) },
                        size = 24.dp,
                    ) {
                        BookweenLabel(
                            "×",
                            13,
                            BookweenPalette.textMuted,
                            FontWeight.W500,
                            modifier = Modifier.semantics {
                                contentDescription = "Remove $keyword"
                            },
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
                // The site commits on Enter or on blur, neither of which a
                // Compose field reports without taking over its whole keyboard
                // contract. A visible Add is the same promise said out loud.
                TapTarget(onClick = { add() }, size = 32.dp, tag = WriteTags.EDITOR_KEYWORD_ADD) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(BookweenPalette.accent)
                            .semantics { contentDescription = "Add keyword" },
                        contentAlignment = Alignment.Center,
                    ) { BookweenLabel("+", 15, BookweenPalette.accentContrast, FontWeight.W700) }
                }
            } else if (doc.keywords.size < PublishRules.MAX_KEYWORDS) {
                TapTarget(onClick = { adding = true }, size = 32.dp, tag = WriteTags.EDITOR_KEYWORD_ADD) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(BookweenColorsUsed.c0FFFFFFF)
                            .semantics { contentDescription = "Add keyword" },
                        contentAlignment = Alignment.Center,
                    ) { BookweenLabel("+", 15, BookweenPalette.textMuted, FontWeight.W500) }
                }
            }
        }
    }
}

/**
 * The cover, its credit and its alt text.
 *
 * A 16:9 DASHED box, which is the ratio every surface that renders a cover
 * uses — the site's own comment says a fixed height made the preview 1.94:1 on
 * a phone, so the writer never saw the crop the reader would get. The label
 * above it is `hidden md:block` on the site and so is not drawn here.
 */
@Composable
private fun CoverImageField(doc: EditorDoc, onChange: (EditorDoc) -> Unit, onPick: () -> Unit) {
    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.testTag(WriteTags.EDITOR_COVER),
    ) {
        val url = doc.coverImageUrl
        if (url == null) {
            val edge = BookweenPalette.border
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                    .background(BookweenPalette.input)
                    .drawBehind {
                        drawRoundRect(
                            color = edge,
                            style = Stroke(
                                width = 1.dp.toPx(),
                                pathEffect = PathEffect.dashPathEffect(
                                    floatArrayOf(6.dp.toPx(), 6.dp.toPx()),
                                ),
                            ),
                            cornerRadius = androidx.compose.ui.geometry.CornerRadius(
                                BookweenForms.ControlRadius.toPx(),
                            ),
                        )
                    }
                    .clickable(onClick = onPick),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterVertically),
            ) {
                Image(
                    painter = painterResource(BookweenIcons.image),
                    contentDescription = null,
                    colorFilter = ColorFilter.tint(BookweenPalette.textMuted),
                    modifier = Modifier.size(20.dp),
                )
                // The site says "Add or drop a cover image" here. There is
                // nothing to drop onto a phone, but the sentence is the site's
                // and the founder's rule is that the app says what the site
                // says; tapping does what both do.
                BookweenLabel("Add or drop a cover image", 11, BookweenPalette.textMuted)
                BookweenLabel("16:9 · 1600×900 recommended", 10, BookweenPalette.textFaint)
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
                        // it. An alt describing a picture that is gone is how a
                        // published article ends up with a caption for nothing.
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
                            .background(BookweenPalette.canvas)
                            .semantics { contentDescription = "Remove cover image" },
                        contentAlignment = Alignment.Center,
                    ) { BookweenLabel("×", 14, BookweenPalette.text, FontWeight.W700) }
                }
            }
        }

        // "© " and then the credit, on ONE 11px line with no box around it —
        // the site draws a bare input inside a label, and a bordered field
        // here made the app's cover look like a form where the site's looks
        // like a caption. The founder photographed the two side by side.
        Row(verticalAlignment = Alignment.CenterVertically) {
            BookweenLabel("©", 11, BookweenPalette.textMuted, modifier = Modifier.padding(end = 6.dp))
            Box(modifier = Modifier.weight(1f)) {
                if (doc.coverImageCredit.isNullOrEmpty()) {
                    BookweenLabel("Image credit (optional)", 11, BookweenPalette.textMuted)
                }
                BasicTextField(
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
                    singleLine = true,
                    textStyle = TextStyle(
                        fontSize = 11.sp,
                        lineHeight = 16.sp,
                        color = BookweenPalette.body,
                    ),
                    cursorBrush = SolidColor(BookweenPalette.accent),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag(WriteTags.EDITOR_COVER_CREDIT),
                )
            }
        }

        // Alt text lives with the picture it describes, and only when there IS
        // one: alt text for no image is nothing.
        if (url != null) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                MetaLabel("Alt text")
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
