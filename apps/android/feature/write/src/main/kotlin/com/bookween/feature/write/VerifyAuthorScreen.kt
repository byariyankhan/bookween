package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.network.VerificationCategoryDto
import com.bookween.tokens.BookweenPalette

/** What the form is holding at any moment, so the route owns the state and the screen draws it. */
data class ApplyFormState(
    val categories: List<VerificationCategoryDto> = emptyList(),
    val categoriesLoaded: Boolean = false,
    val selected: String? = null,
    val expanded: Boolean = false,
    val notes: String = "",
    val documentName: String? = null,
    val uploading: Boolean = false,
    val submitting: Boolean = false,
    val error: String? = null,
)

/**
 * "Apply for Verification" — where the sheet's only button leads.
 *
 * The document is optional and stays optional: the web sends
 * `documentIds: documentId ? [documentId] : []`, so an application with
 * nothing attached is a normal application. The notes are not optional, and
 * the guard is client-side first so an empty note never costs a round trip.
 */
@Composable
fun VerifyAuthorScreen(
    state: ApplyFormState,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onSelect: (String) -> Unit = {},
    onToggleCategories: () -> Unit = {},
    onNotes: (String) -> Unit = {},
    onPickDocument: () -> Unit = {},
    onSubmit: () -> Unit = {},
) {
    val chosen = state.categories.firstOrNull { it.slug == state.selected }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(WriteTags.APPLY),
    ) {
        WriteHeader(
            title = "",
            backLabel = "Back",
            onBack = onBack,
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(top = 16.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            ScreenIntro(
                "Apply for Verification",
                "Tell us about your expertise and what you'd like to publish on Bookween.",
            )

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                FieldLabel("Choose your category")
                BookweenSelect(
                    // "Loading categories…" with U+2026, and it is the ONLY
                    // option until the list arrives — the same state the web
                    // gets stuck in permanently when the fetch fails. Here a
                    // failure says so instead, further down.
                    value = chosen?.name ?: if (state.categoriesLoaded) "" else "Loading categories…",
                    placeholder = "Choose your category",
                    expanded = state.expanded,
                    onToggle = onToggleCategories,
                ) {
                    for (category in state.categories) {
                        OptionRow(
                            label = category.name,
                            selected = category.slug == state.selected,
                            onClick = { onSelect(category.slug) },
                            tag = WriteTags.option(category.slug),
                        )
                    }
                }
                BookweenLabel(
                    "Select one category that best represents your expertise. " +
                        "Your badge will appear next to your name.",
                    12,
                    BookweenPalette.textMuted,
                    lineHeight = 18,
                )
            }

            val criteria = chosen?.criteria
            if (!criteria.isNullOrBlank()) {
                NoteCard {
                    BookweenLabel("What we look for:", 13, BookweenPalette.text, FontWeight.W700)
                    BookweenLabel(criteria, 13, BookweenPalette.textMuted, lineHeight = 19)
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                BookweenLabel("Document & Notes", 16, BookweenPalette.text, FontWeight.W700)
                BookweenLabel(
                    "Upload a relevant document (portfolio, published work, credentials) and " +
                        "share your profile links so we can review your background.",
                    13,
                    BookweenPalette.textMuted,
                    lineHeight = 19,
                )
            }

            DashedBox(
                onClick = onPickDocument,
                enabled = !state.uploading && !state.submitting,
                tag = WriteTags.APPLY_UPLOAD,
            ) {
                Column(
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    horizontalAlignment = androidx.compose.ui.Alignment.CenterHorizontally,
                ) {
                    BookweenLabel("↑", 18, BookweenPalette.textMuted, FontWeight.W700)
                    BookweenLabel(
                        when {
                            state.uploading -> "Uploading…"
                            state.documentName != null -> state.documentName
                            else -> "Tap to upload a document"
                        },
                        13,
                        BookweenPalette.text,
                        FontWeight.W600,
                    )
                    BookweenLabel("PDF, JPG, PNG - Max 4MB", 11, BookweenPalette.textFaint)
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                FieldLabel("Verification notes and links")
                BookweenTextArea(
                    value = state.notes,
                    onValueChange = onNotes,
                    placeholder = NOTES_PLACEHOLDER,
                    maxLength = MAX_NOTES_LENGTH,
                    tag = WriteTags.APPLY_NOTES,
                )
            }

            state.error?.let { message ->
                BookweenLabel(
                    message,
                    13,
                    BookweenPalette.error,
                    lineHeight = 19,
                    modifier = Modifier.testTag(WriteTags.APPLY_ERROR),
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(BookweenPalette.canvas)
                .padding(horizontal = 20.dp)
                .padding(bottom = 16.dp)
                .navigationBarsPadding(),
        ) {
            PrimaryButton(
                label = "Submit Application",
                busyLabel = "Submitting…",
                busy = state.submitting,
                // Disabled while an upload is in flight, the same rule the web
                // applies — submitting mid-upload would attach nothing.
                enabled = !state.uploading && state.selected != null,
                onClick = onSubmit,
                tag = WriteTags.APPLY_SUBMIT,
            )
        }
    }
}

/** "Application Submitted" — the receipt. */
@Composable
fun ApplicationSubmittedScreen(modifier: Modifier = Modifier, onDone: () -> Unit = {}) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .padding(horizontal = 24.dp)
            .testTag(WriteTags.SUBMITTED),
        verticalArrangement = Arrangement.Center,
    ) {
        ClockGlyph(36.dp, BookweenPalette.gold)
        BookweenLabel(
            "Application Submitted",
            20,
            BookweenPalette.text,
            FontWeight.W700,
            modifier = Modifier.padding(top = 20.dp),
        )
        BookweenLabel(
            "Thank you for applying to become a verified publisher on Bookween.",
            14,
            BookweenPalette.textMuted,
            lineHeight = 21,
            modifier = Modifier.padding(top = 10.dp),
        )
        NoteCard(modifier = Modifier.padding(top = 24.dp)) {
            BookweenLabel(
                "Estimated review time: 3-5 business days",
                13,
                BookweenPalette.text,
                FontWeight.W500,
            )
        }
        PrimaryButton(
            label = "Done",
            onClick = onDone,
            modifier = Modifier.padding(top = 24.dp),
        )
    }
}

internal const val MAX_NOTES_LENGTH = 1000

internal const val NOTES_PLACEHOLDER =
    "Tell us about your work, expertise, and what kind of article you'd like to publish on " +
        "Bookween.\n\nInclude your portfolio or profile links (e.g. LinkedIn, personal website, " +
        "published articles)..."

internal const val NOTES_REQUIRED = "Add a short note about your work before submitting."
internal const val SUBMIT_FAILED = "Couldn't submit your application — try again."
internal const val DOCUMENT_TOO_LARGE = "File is too large (max 4MB)."
internal const val DOCUMENT_FAILED = "Couldn't upload that file — try again."
internal const val CATEGORIES_FAILED = "Couldn't load the categories — check your connection."
