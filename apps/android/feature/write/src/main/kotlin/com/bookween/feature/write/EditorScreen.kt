package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateMap
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import coil3.compose.AsyncImage
import com.bookween.core.design.AnimatedBookLogo
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.TapTarget
import com.bookween.core.model.ArticleTitle
import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import com.bookween.core.model.Mark
import com.bookween.core.model.MarkRange
import com.bookween.core.model.Marks
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.model.TextDiff
import com.bookween.core.network.SeriesOptionDto
import com.bookween.tokens.BookweenPalette

/**
 * The editor.
 *
 * Two things here are not the web's, on purpose.
 *
 * The COUNTER under the title is always visible. The site hides it below
 * 768px — `md:block` — so a phone gets no counter at all and a writer
 * discovers the 40-character minimum only when publishing refuses them.
 * Bookween is written on phones.
 *
 * The SAVE STATUS tells the truth. The web's autosave swallows every failure
 * and flips to "Saved" regardless; see [SaveStatus.Failed].
 *
 * Everything else is the site's phone editor in its own order: the brand
 * header, the draft bar, the title, the metadata block, the cover, the body,
 * and the formatting bar along the bottom.
 */
@Composable
fun EditorScreen(
    doc: EditorDoc,
    status: SaveStatus,
    modifier: Modifier = Modifier,
    publishing: Boolean = false,
    categories: List<TaxonomyEntryDto> = emptyList(),
    topics: List<TaxonomyEntryDto> = emptyList(),
    seriesOptions: List<SeriesOptionDto> = emptyList(),
    canPublishMembersOnly: Boolean = true,
    creatingSeries: Boolean = false,
    seriesError: String? = null,
    toast: String? = null,
    onChange: (EditorDoc) -> Unit = {},
    onBack: () -> Unit = {},
    onPublish: () -> Unit = {},
    onInsertImage: (afterIndex: Int) -> Unit = {},
    onPickCover: () -> Unit = {},
    onCreateSeries: (String) -> Unit = {},
) {
    val values = remember { SnapshotStateMap<Long, TextFieldValue>() }
    var focusedId by remember { mutableStateOf(doc.blocks.firstOrNull()?.id ?: 0L) }
    var expanded by rememberSaveable { mutableStateOf(false) }
    var menu by remember { mutableStateOf<MetaKey?>(null) }
    var linkSheet by remember { mutableStateOf(false) }
    var altSheet by remember { mutableStateOf(false) }
    var requestFocusOn by remember { mutableStateOf<Long?>(null) }
    val bodyFocus = remember { FocusRequester() }

    val focusedIndex = doc.blocks.indexOfFirst { it.id == focusedId }.coerceAtLeast(0)
    val focusedBlock = doc.blocks.getOrNull(focusedIndex)
    val selection = values[focusedId]?.selection

    fun replaceBlocks(blocks: List<EditorBlock>) = onChange(doc.copy(blocks = blocks))

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(WriteTags.EDITOR),
    ) {
        BrandHeader()

        EditorBar(
            status = status,
            publishing = publishing,
            published = doc.isPublished,
            onBack = onBack,
            onPublish = onPublish,
        )

        (status as? SaveStatus.Failed)?.let { failed ->
            BookweenLabel(
                failed.message,
                12,
                BookweenPalette.error,
                lineHeight = 17,
                modifier = Modifier
                    .fillMaxWidth()
                    .background(BookweenPalette.error.copy(alpha = 0.12f))
                    .padding(horizontal = 20.dp, vertical = 8.dp),
            )
        }

        toast?.let {
            BookweenLabel(
                it,
                12,
                BookweenPalette.text,
                lineHeight = 17,
                modifier = Modifier
                    .fillMaxWidth()
                    .background(BookweenPalette.raised)
                    .padding(horizontal = 20.dp, vertical = 8.dp)
                    .testTag(WriteTags.EDITOR_TOAST),
            )
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                // px-5 pt-6 pb-20 — the site's own writing column on a phone.
                .padding(horizontal = 20.dp)
                .padding(top = 24.dp, bottom = 80.dp),
        ) {
            TitleField(
                title = doc.title,
                onTitle = { onChange(doc.copy(title = it)) },
                onEnter = { runCatching { bodyFocus.requestFocus() } },
            )

            // mt-3 between the title and the metadata grid.
            Box(modifier = Modifier.height(12.dp))

            // No counter, and no rule under the title. Both are `md:block` on
            // the site — desktop only — and this screen drew them on a phone,
            // which the founder photographed on 2026-09-10. The 40-character
            // minimum is still enforced, by the publish screen's issue list
            // and by the endpoint, which is where the site puts it.

            PublishSettingsBlock(
                doc = doc,
                categories = categories,
                topics = topics,
                menu = menu,
                onMenu = { menu = if (menu == it) null else it },
                onChange = onChange,
                onPickCover = onPickCover,
                seriesOptions = seriesOptions,
                canPublishMembersOnly = canPublishMembersOnly,
                creatingSeries = creatingSeries,
                seriesError = seriesError,
                onCreateSeries = onCreateSeries,
            )

            // The site draws "Write your article here..." over an empty body —
            // empty meaning no text AND no images, so re-opening a draft that
            // is only a photograph does not put the hint on top of it.
            val bodyEmpty = doc.blocks.all { it.kind.isText && it.text.isBlank() }

            // mt-6 before the body.
            Box(modifier = Modifier.height(24.dp))

            doc.blocks.forEachIndexed { index, block ->
                BlockRow(
                    block = block,
                    index = index,
                    placeholder = "Write your article here...".takeIf { bodyEmpty && index == 0 },
                    ordinal = orderedOrdinal(doc.blocks, index),
                    focused = block.id == focusedId,
                    value = values[block.id],
                    firstFocus = if (index == 0) bodyFocus else null,
                    requestFocus = requestFocusOn == block.id,
                    onFocusRequested = { requestFocusOn = null },
                    onValue = { next ->
                        values[block.id] = next
                        focusedId = block.id
                    },
                    onFocus = { focusedId = block.id },
                    onEdit = { text, marks ->
                        replaceBlocks(
                            doc.blocks.toMutableList().also {
                                it[index] = block.copy(text = text, marks = marks)
                            },
                        )
                    },
                    onSplit = { at ->
                        val (head, tail) = splitBlock(block, at, doc.nextBlockId())
                        values[block.id] = TextFieldValue(head.text, androidx.compose.ui.text.TextRange(head.text.length))
                        values[tail.id] = TextFieldValue(tail.text, androidx.compose.ui.text.TextRange(0))
                        replaceBlocks(
                            doc.blocks.toMutableList().also {
                                it[index] = head
                                it.add(index + 1, tail)
                            },
                        )
                        focusedId = tail.id
                        requestFocusOn = tail.id
                    },
                    onMergeBack = {
                        val previous = doc.blocks.getOrNull(index - 1) ?: return@BlockRow false
                        if (!previous.kind.isText) {
                            // A rule or an image before this one: remove IT
                            // rather than merging text into something that has
                            // none. Backspace at the top of a paragraph is how
                            // a writer deletes the rule above it.
                            replaceBlocks(doc.blocks.toMutableList().also { it.removeAt(index - 1) })
                            return@BlockRow true
                        }
                        val merged = mergeBlocks(previous, block)
                        values[previous.id] = TextFieldValue(
                            merged.text,
                            androidx.compose.ui.text.TextRange(previous.text.length),
                        )
                        replaceBlocks(
                            doc.blocks.toMutableList().also {
                                it[index - 1] = merged
                                it.removeAt(index)
                            },
                        )
                        focusedId = merged.id
                        requestFocusOn = merged.id
                        true
                    },
                    onRemove = {
                        val remaining = doc.blocks.toMutableList().also { it.removeAt(index) }
                        replaceBlocks(remaining.ifEmpty { listOf(EditorBlock(doc.nextBlockId(), BlockKind.PARAGRAPH)) })
                    },
                )
            }
        }

        EditorToolbar(
            expanded = expanded,
            isActive = { tool -> isToolActive(tool, focusedBlock, selection) },
            isEnabled = { tool -> isToolEnabled(tool, focusedBlock, selection) },
            onToggleExpanded = { expanded = !expanded },
            onTool = { tool ->
                when (tool) {
                    Tool.LINK -> linkSheet = true
                    Tool.ALT -> altSheet = true
                    Tool.IMAGE -> onInsertImage(focusedIndex)
                    Tool.RULE -> {
                        val rule = EditorBlock(doc.nextBlockId(), BlockKind.RULE)
                        val after = EditorBlock(doc.nextBlockId() + 1, BlockKind.PARAGRAPH)
                        replaceBlocks(
                            doc.blocks.toMutableList().also {
                                it.add(focusedIndex + 1, rule)
                                it.add(focusedIndex + 2, after)
                            },
                        )
                        focusedId = after.id
                        requestFocusOn = after.id
                    }
                    else -> {
                        val block = focusedBlock ?: return@EditorToolbar
                        val updated = applyTool(tool, block, selection)
                        if (updated != null) {
                            replaceBlocks(
                                doc.blocks.toMutableList().also { it[focusedIndex] = updated },
                            )
                        }
                    }
                }
            },
            // `union`, not `imePadding().navigationBarsPadding()`. The two
            // insets OVERLAP — an open keyboard already covers the gesture bar
            // — so chaining them adds that bar's height on top of a keyboard
            // that has it, and the padding sits INSIDE this node, below the
            // bar's own background: a band of bare canvas between the
            // formatting bar and the keyboard, which is what the founder
            // photographed while typing an article on 2026-09-10.
            //
            // The message composer had the same band for the same reason and
            // ThreadScreen carries the same line. A union takes the larger of
            // the two: the keyboard while it is open, the gesture bar when it
            // is not.
            modifier = Modifier.windowInsetsPadding(
                WindowInsets.ime.union(WindowInsets.navigationBars),
            ),
        )
    }

    if (linkSheet) {
        LinkSheet(
            initial = focusedBlock?.let { block ->
                selection?.let { range ->
                    block.marks.firstOrNull {
                        it.mark == Mark.LINK && it.start <= range.min && it.end >= range.max
                    }?.href
                }
            }.orEmpty(),
            onDismiss = { linkSheet = false },
            onApply = { href ->
                linkSheet = false
                val block = focusedBlock ?: return@LinkSheet
                val range = selection ?: return@LinkSheet
                if (range.collapsed) return@LinkSheet
                replaceBlocks(
                    doc.blocks.toMutableList().also {
                        it[focusedIndex] = block.copy(
                            marks = Marks.toggle(block.marks, range.min, range.max, Mark.LINK, href),
                        )
                    },
                )
            },
        )
    }

    if (altSheet) {
        val image = focusedBlock?.takeIf { it.kind == BlockKind.IMAGE }
        AltSheet(
            initial = image?.alt.orEmpty(),
            onDismiss = { altSheet = false },
            onApply = { alt ->
                altSheet = false
                if (image == null) return@AltSheet
                replaceBlocks(
                    doc.blocks.toMutableList().also {
                        it[focusedIndex] = image.copy(alt = alt.ifBlank { null })
                    },
                )
            },
        )
    }
}

/**
 * The 56dp brand strip above the draft bar.
 *
 * The site's phone editor opens with it — the mark drawing itself beside a
 * LOWERCASE "bookween" at 18px — and the app opened straight onto the draft
 * bar instead, which made the editor the one screen with no brand on it.
 *
 * Lowercase is not a slip: the header sets `lowercase` there, while the
 * desktop bar right beside it in the same file writes "Bookween". Both are
 * copied as they are written.
 */
@Composable
private fun BrandHeader() {
    Column(modifier = Modifier.fillMaxWidth().background(BookweenPalette.chrome)) {
        Row(
            modifier = Modifier
                .statusBarsPadding()
                .fillMaxWidth()
                .height(56.dp)
                .padding(horizontal = 16.dp)
                .testTag(WriteTags.EDITOR_BRAND),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            AnimatedBookLogo(modifier = Modifier.size(32.dp))
            BookweenLabel(
                "bookween",
                18,
                BookweenPalette.text,
                FontWeight.W600,
                modifier = Modifier.padding(start = 4.dp),
            )
        }
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
    }
}

/**
 * The 48dp bar: back, "Draft", the dot, the word, and Publish.
 *
 * The mobile Publish button says "Publishing..." with three periods while the
 * desktop one says "Publishing…" with an ellipsis. This is the phone.
 */
@Composable
private fun EditorBar(
    status: SaveStatus,
    publishing: Boolean,
    published: Boolean,
    onBack: () -> Unit,
    onPublish: () -> Unit,
) {
    val label = when (status) {
        SaveStatus.Saved -> "Saved"
        SaveStatus.Saving -> "Saving…"
        // A failed save is UNSAVED, which is what the word means. The dot and
        // the line under the bar carry the rest.
        SaveStatus.Unsaved, is SaveStatus.Failed -> "Unsaved"
    }
    val dot = when (status) {
        SaveStatus.Saved -> BookweenPalette.online
        is SaveStatus.Failed -> BookweenPalette.error
        else -> BookweenPalette.textFaint
    }

    Column(modifier = Modifier.fillMaxWidth().background(BookweenPalette.chrome)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TapTarget(onBack, tag = WriteTags.EDITOR_BACK) {
                // The site's own arrow, not a "←" glyph: the same drawable the
                // rest of the app goes back with, at the 20px it uses there.
                Image(
                    painter = painterResource(BookweenIcons.arrowLeft),
                    contentDescription = null,
                    colorFilter = ColorFilter.tint(BookweenPalette.text),
                    modifier = Modifier
                        .size(20.dp)
                        .semantics { contentDescription = "Back to previous page" },
                )
            }
            // 13px muted, the whole row — "Draft", the dot and the word are one
            // line of secondary text on the site, not a heading with a status
            // after it. This drew "Draft" in white at 14sp semibold.
            BookweenLabel("Draft", 13, BookweenPalette.textMuted)
            Box(
                modifier = Modifier
                    .padding(start = 10.dp, end = 6.dp)
                    .size(6.dp)
                    .clip(CircleShape)
                    .background(dot),
            )
            BookweenLabel(
                label,
                13,
                BookweenPalette.textMuted,
                modifier = Modifier.testTag(WriteTags.EDITOR_STATUS),
            )
            Box(modifier = Modifier.weight(1f))
            Box(
                modifier = Modifier
                    .padding(end = 8.dp)
                    // h-7 px-4 text-xs on the site: 28 tall with 16 of padding
                    // either side, not the 32 and 14 this had.
                    .height(28.dp)
                    .clip(RoundedCornerShape(percent = 50))
                    .background(BookweenPalette.accent.copy(alpha = if (publishing) 0.6f else 1f))
                    .clickable(enabled = !publishing, onClick = onPublish)
                    .padding(horizontal = 16.dp)
                    .testTag(WriteTags.EDITOR_PUBLISH),
                contentAlignment = Alignment.Center,
            ) {
                BookweenLabel(
                    // The site's own three strings, in the site's own order:
                    // "Publishing..." with three periods while it works — the
                    // DESKTOP button uses an ellipsis — then "Update" for an
                    // article that is already live, "Publish" for one that is
                    // not.
                    if (publishing) "Publishing..." else if (published) "Update" else "Publish",
                    12,
                    BookweenPalette.accentContrast,
                    FontWeight.W600,
                )
            }
        }
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
    }
}

@Composable
private fun TitleField(title: String, onTitle: (String) -> Unit, onEnter: () -> Unit) {
    Box {
        if (title.isEmpty()) {
            // `placeholder:text-text/30` on the site — the body colour at 30%,
            // which is fainter than the muted grey this used.
            BookweenLabel(
                "Title",
                24,
                BookweenPalette.text.copy(alpha = 0.3f),
                FontWeight.W700,
                lineHeight = 28,
            )
        }
        BasicTextField(
            value = title,
            onValueChange = { next ->
                // Enter moves into the body rather than inserting a newline,
                // which is what the site's textarea does with a keydown guard.
                if (next.contains('\n')) {
                    onTitle(next.replace("\n", ""))
                    onEnter()
                } else {
                    onTitle(next)
                }
            },
            textStyle = TextStyle(
                fontSize = 24.sp,
                lineHeight = 28.sp,
                fontWeight = FontWeight.W700,
                color = BookweenPalette.text,
                fontFamily = FontFamily.Default,
            ),
            cursorBrush = SolidColor(BookweenPalette.accent),
            modifier = Modifier.fillMaxWidth().testTag(WriteTags.EDITOR_TITLE),
        )
    }
}

@Composable
private fun BlockRow(
    block: EditorBlock,
    index: Int,
    ordinal: Int,
    placeholder: String? = null,
    focused: Boolean,
    value: TextFieldValue?,
    firstFocus: FocusRequester?,
    requestFocus: Boolean,
    onFocusRequested: () -> Unit,
    onValue: (TextFieldValue) -> Unit,
    onFocus: () -> Unit,
    onEdit: (String, List<MarkRange>) -> Unit,
    onSplit: (Int) -> Unit,
    onMergeBack: () -> Boolean,
    onRemove: () -> Unit,
) {
    if (!block.kind.isText) {
        NonTextBlock(block, focused, onFocus, onRemove)
        return
    }

    val requester = remember(block.id) { FocusRequester() }
    androidx.compose.runtime.LaunchedEffect(requestFocus) {
        if (requestFocus) {
            runCatching { requester.requestFocus() }
            onFocusRequested()
        }
    }

    // The field's value is the map's, seeded from the block. They only differ
    // when the document changed from outside — a draft finishing its load —
    // and then the block wins.
    val current = value?.takeIf { it.text == block.text }
        ?: TextFieldValue(block.text, androidx.compose.ui.text.TextRange(block.text.length))

    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        verticalAlignment = Alignment.Top,
    ) {
        when (block.kind) {
            BlockKind.BULLET_ITEM -> BookweenLabel(
                "•",
                16,
                BookweenPalette.textMuted,
                modifier = Modifier.padding(end = 10.dp, top = 4.dp),
            )
            BlockKind.ORDERED_ITEM -> BookweenLabel(
                "$ordinal.",
                16,
                BookweenPalette.textMuted,
                modifier = Modifier.padding(end = 10.dp, top = 4.dp),
            )
            BlockKind.QUOTE -> Box(
                modifier = Modifier
                    .padding(end = 12.dp)
                    .width(3.dp)
                    .heightIn(min = 24.dp)
                    .background(BookweenPalette.accent),
            )
            else -> Unit
        }

        Box(modifier = Modifier.weight(1f)) {
        if (placeholder != null) {
            BookweenLabel(placeholder, 16, BookweenPalette.textMuted, lineHeight = 29)
        }
        BasicTextField(
            value = current,
            onValueChange = { next ->
                if (next.text.contains('\n')) {
                    onSplit(next.text.indexOf('\n'))
                    return@BasicTextField
                }
                if (next.text != current.text) {
                    val edit = TextDiff.between(current.text, next.text)
                    onEdit(next.text, Marks.afterEdit(block.marks, edit.from, edit.until, edit.inserted))
                }
                onValue(next)
            },
            textStyle = styleFor(block.kind),
            cursorBrush = SolidColor(BookweenPalette.accent),
            // The marks are drawn by the READER's own text builder — the same
            // function that draws the published article — so what a writer
            // sees while typing is what the article will look like. It also
            // means Bengali is cut into script runs here too, which a plain
            // TextStyle would not do.
            visualTransformation = { original ->
                TransformedText(
                    ArticleText.build(
                        Marks.runs(original.text, block.marks),
                        baseWeight = if (block.kind.headingLevel != null) FontWeight.W700 else FontWeight.W400,
                    ),
                    OffsetMapping.Identity,
                )
            },
            modifier = Modifier
                .fillMaxWidth()
                .focusRequester(firstFocus ?: requester)
                .onFocusChanged { if (it.isFocused) onFocus() }
                .onPreviewKeyEvent { event ->
                    // Backspace with the caret at the very start joins this
                    // block to the one above. Without it an empty heading or a
                    // stray list item cannot be removed at all — there is
                    // nothing left in it to delete.
                    val atStart = current.selection.collapsed && current.selection.start == 0
                    if (event.type == KeyEventType.KeyDown &&
                        event.key == Key.Backspace &&
                        atStart &&
                        index > 0
                    ) {
                        onMergeBack()
                    } else {
                        false
                    }
                }
                .testTag(WriteTags.block(index)),
        )
        }
    }
}

@Composable
private fun NonTextBlock(
    block: EditorBlock,
    focused: Boolean,
    onFocus: () -> Unit,
    onRemove: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp)
            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
            .then(
                if (focused) Modifier.border(
                    1.dp,
                    BookweenPalette.accent,
                    RoundedCornerShape(BookweenForms.ControlRadius),
                ) else Modifier,
            )
            .clickable(onClick = onFocus)
            .padding(4.dp),
    ) {
        when (block.kind) {
            BlockKind.RULE -> HorizontalDivider(
                modifier = Modifier.padding(vertical = 12.dp),
                thickness = 1.dp,
                color = BookweenPalette.border,
            )
            else -> Column {
                AsyncImage(
                    model = block.src,
                    contentDescription = block.alt,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(BookweenForms.ControlRadius)),
                )
                BookweenLabel(
                    // An image with no alt says so, because that is a publish
                    // blocker for a COVER and plain bad manners for a body
                    // image. Silence would hide it.
                    block.alt ?: "No description yet — use ALT.",
                    11,
                    if (block.alt == null) BookweenPalette.textFaint else BookweenPalette.textMuted,
                    modifier = Modifier.padding(top = 6.dp),
                )
            }
        }
        if (focused) {
            TapTarget(
                onRemove,
                size = 32.dp,
                modifier = Modifier.align(Alignment.TopEnd),
            ) {
                Box(
                    modifier = Modifier
                        .size(24.dp)
                        .clip(CircleShape)
                        .background(BookweenPalette.canvas)
                        .semantics {
                            contentDescription =
                                if (block.kind == BlockKind.RULE) "Remove horizontal rule"
                                else "Remove image"
                        },
                    contentAlignment = Alignment.Center,
                ) { BookweenLabel("×", 14, BookweenPalette.text, FontWeight.W700) }
            }
        }
    }
}

private fun styleFor(kind: BlockKind): TextStyle = when (kind) {
    BlockKind.HEADING_2 -> TextStyle(
        fontSize = 22.sp, lineHeight = 30.sp, fontWeight = FontWeight.W700,
        color = BookweenPalette.text, fontFamily = FontFamily.Default,
    )
    BlockKind.HEADING_3 -> TextStyle(
        fontSize = 18.sp, lineHeight = 26.sp, fontWeight = FontWeight.W700,
        color = BookweenPalette.text, fontFamily = FontFamily.Default,
    )
    BlockKind.CODE -> TextStyle(
        fontSize = 14.sp, lineHeight = 22.sp, color = BookweenPalette.text,
        fontFamily = FontFamily.Monospace,
    )
    // 16px / 1.8, the site's article body.
    else -> TextStyle(
        fontSize = 16.sp, lineHeight = 29.sp, color = BookweenPalette.body,
        fontFamily = FontFamily.Default,
    )
}

/** The number a reader sees beside an ordered item: its place in ITS run. */
internal fun orderedOrdinal(blocks: List<EditorBlock>, index: Int): Int {
    if (blocks.getOrNull(index)?.kind != BlockKind.ORDERED_ITEM) return 0
    var ordinal = 1
    var walk = index - 1
    while (walk >= 0 && blocks[walk].kind == BlockKind.ORDERED_ITEM) {
        ordinal++
        walk--
    }
    return ordinal
}
