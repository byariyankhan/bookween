package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.foundation.text.BasicText
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import androidx.compose.ui.unit.sp
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.design.TapTarget
import com.bookween.core.model.Inline
import com.bookween.core.model.Mark
import com.bookween.core.model.SiteTime
import com.bookween.core.network.DraftSummaryDto
import com.bookween.tokens.BookweenPalette
import java.time.Instant

/**
 * "My Drafts".
 *
 * This list is not a nicety. Its own header comment on the site records that
 * shipping Write without it was a founder-reported bug: there was no way back
 * to an existing draft without knowing its URL. On a phone there is no URL bar
 * at all, so without this screen a draft closed is a draft lost.
 */
@Composable
fun DraftsScreen(
    drafts: List<DraftSummaryDto>,
    modifier: Modifier = Modifier,
    now: Instant = Instant.now(),
    openMenuFor: String? = null,
    pendingDelete: DraftSummaryDto? = null,
    deleting: Boolean = false,
    deleteError: String? = null,
    onBack: () -> Unit = {},
    onOpen: (DraftSummaryDto) -> Unit = {},
    onMenu: (String?) -> Unit = {},
    onAskDelete: (DraftSummaryDto) -> Unit = {},
    onConfirmDelete: () -> Unit = {},
    onCancelDelete: () -> Unit = {},
    onNewArticle: () -> Unit = {},
) {
    Box(modifier = modifier.fillMaxSize().background(BookweenPalette.canvas).testTag(WriteTags.DRAFTS)) {
        Column(modifier = Modifier.fillMaxSize()) {
            WriteHeader(
                title = "My Drafts",
                backLabel = "Go back",
                onBack = onBack,
                backTag = WriteTags.DRAFTS_BACK,
            )

            LazyColumn(
                modifier = Modifier.fillMaxWidth().weight(1f),
                contentPadding = androidx.compose.foundation.layout.PaddingValues(
                    start = 20.dp, end = 20.dp, top = 16.dp, bottom = 24.dp,
                ),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                item {
                    BookweenLabel(
                        // The count renders even at zero — "0 drafts · autosaved
                        // across devices" — because the sentence is about where
                        // drafts live, not about how many there are.
                        "${drafts.size} ${if (drafts.size == 1) "draft" else "drafts"}" +
                            " · autosaved across devices",
                        12,
                        BookweenPalette.textSecondary,
                    )
                }

                if (drafts.isEmpty()) {
                    item {
                        NoteCard(modifier = Modifier.testTag(WriteTags.DRAFTS_EMPTY)) {
                            BookweenLabel("No drafts yet", 15, BookweenPalette.text, FontWeight.W600)
                            BookweenLabel(
                                "Anything you start writing is saved here automatically until " +
                                    "you publish it.",
                                13,
                                BookweenPalette.textMuted,
                                lineHeight = 19,
                            )
                        }
                    }
                } else {
                    items(drafts, key = { it.id }) { draft ->
                        DraftCard(
                            draft = draft,
                            now = now,
                            menuOpen = openMenuFor == draft.id,
                            onOpen = { onOpen(draft) },
                            onMenu = { onMenu(if (openMenuFor == draft.id) null else draft.id) },
                            onDismissMenu = { onMenu(null) },
                            onDelete = { onAskDelete(draft) },
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 16.dp)
                    .navigationBarsPadding(),
            ) {
                PrimaryButton("New Article", onNewArticle, tag = WriteTags.DRAFTS_NEW)
            }
        }

        // There was an invisible full-screen catcher here to close an open
        // menu, and it covered the MENU as well: it is drawn after the list,
        // so every tap on "Continue writing" or "Delete draft" hit the catcher
        // instead and the menu simply shut. Nothing in this menu worked, and
        // the founder reported exactly that on 2026-09-10. The site has the
        // same catcher, but its menu carries a higher z-index and sits above
        // it; Compose has no z-index here, only order.
        //
        // The menu is a Popup now — its own window, above everything, with
        // outside taps dismissing it — so the catcher is gone rather than
        // fixed. See DraftCard.

        if (pendingDelete != null) {
            DeleteDraftSheet(
                deleting = deleting,
                error = deleteError,
                onConfirm = onConfirmDelete,
                onCancel = onCancelDelete,
            )
        }
    }
}

@Composable
private fun DraftCard(
    draft: DraftSummaryDto,
    now: Instant,
    menuOpen: Boolean,
    onOpen: () -> Unit,
    onMenu: () -> Unit,
    onDismissMenu: () -> Unit,
    onDelete: () -> Unit,
) {
    val title = draft.title.trim()
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .background(BookweenPalette.card)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.CardRadius))
            .clickable(onClick = onOpen)
            .padding(16.dp)
            .testTag(WriteTags.draftCard(draft.id)),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                if (title.isEmpty()) {
                    // Italic and muted, as the site draws an unnamed draft —
                    // it is a placeholder, not a title someone chose. The
                    // italic comes from the reader's own ITALIC mark rather
                    // than a second styling path, so a Bengali "Untitled
                    // draft" would still be cut into script runs.
                    BasicText(
                        text = ArticleText.build(
                            listOf(Inline("Untitled draft", marks = setOf(Mark.ITALIC))),
                            pairing = BookweenFonts.Interface,
                        ),
                        style = TextStyle(
                            fontSize = 15.sp,
                            lineHeight = 21.sp,
                            color = BookweenPalette.textMuted,
                        ),
                    )
                } else {
                    BookweenLabel(title, 15, BookweenPalette.text, FontWeight.W700, lineHeight = 21)
                }
                BookweenLabel(
                    "Edited ${SiteTime.relative(SiteTime.parse(draft.updatedAt), now)} · Draft",
                    12,
                    BookweenPalette.textMuted,
                )
            }
            TapTarget(
                onMenu,
                size = 32.dp,
                tag = WriteTags.draftMenu(draft.id),
            ) {
                Box(
                    modifier = Modifier.semantics {
                        contentDescription = "Options for ${title.ifEmpty { "this draft" }}"
                    },
                ) { BookweenLabel("•••", 14, BookweenPalette.textMuted, FontWeight.W700) }
            }
        }

        if (menuOpen) {
            Popup(
                alignment = Alignment.TopEnd,
                onDismissRequest = onDismissMenu,
                properties = PopupProperties(focusable = true),
            ) {
                Column(
                    modifier = Modifier
                        .widthIn(min = 200.dp)
                        .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                        .background(BookweenPalette.popup)
                        .border(
                            1.dp,
                            BookweenPalette.border,
                            RoundedCornerShape(BookweenForms.ControlRadius),
                        ),
                ) {
                    MenuRow("Continue writing", BookweenPalette.text, onOpen)
                    MenuRow("Delete draft", BookweenPalette.error, onDelete)
                }
            }
        }
    }
}

@Composable
private fun MenuRow(label: String, colour: androidx.compose.ui.graphics.Color, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
    ) { BookweenLabel(label, 14, colour, FontWeight.W500) }
}

/**
 * "Delete Draft?"
 *
 * The scrim's name says "Cancel article deletion" and not "Cancel draft
 * deletion", because `delete-article-sheet.tsx` hard-codes it and the drafts
 * list only overrides the visible heading and body. Ported as it is rather
 * than quietly improved: a string that differs between the app and the site
 * is a string somebody has to explain later.
 */
@Composable
private fun DeleteDraftSheet(
    deleting: Boolean,
    error: String?,
    onConfirm: () -> Unit,
    onCancel: () -> Unit,
) {
    BookweenBottomSheet(
        // Escape cancels on the site, but only while not deleting — the same
        // rule here: while the request is in flight the sheet cannot be
        // dismissed out from under it.
        onDismiss = { if (!deleting) onCancel() },
        scrimLabel = "Cancel article deletion",
        tag = WriteTags.DELETE_SHEET,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            BookweenLabel("Delete Draft?", 20, BookweenPalette.text, FontWeight.W700)
            BookweenLabel(
                "This action cannot be undone. Your draft will be permanently removed.",
                14,
                BookweenPalette.textMuted,
                lineHeight = 21,
            )
            error?.let {
                BookweenLabel(
                    it,
                    13,
                    BookweenPalette.error,
                    lineHeight = 19,
                    modifier = Modifier.testTag(WriteTags.DELETE_ERROR),
                )
            }
            DangerButton(
                label = if (deleting) "Deleting..." else "Delete Permanently",
                onClick = onConfirm,
                enabled = !deleting,
                modifier = Modifier.padding(top = 8.dp),
                tag = WriteTags.DELETE_CONFIRM,
            )
            OutlineButton(
                label = "Cancel",
                onClick = onCancel,
                enabled = !deleting,
                tag = WriteTags.DELETE_CANCEL,
            )
        }
    }
}
