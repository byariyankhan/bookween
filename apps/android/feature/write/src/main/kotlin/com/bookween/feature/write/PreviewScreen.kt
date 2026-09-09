package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.model.Inline
import com.bookween.core.model.TiptapWriter
import com.bookween.feature.reader.ArticleBlocks
import com.bookween.tokens.BookweenPalette

/**
 * "Preview · not published yet".
 *
 * The body is drawn by the READER's own renderer — the same component that
 * draws a published article — which is the whole point of a preview and what
 * the site does too (its preview route renders `<ArticleReading>`, not a
 * preview-specific layout). The blocks go out through the schema writer and
 * come back through the reader's parser on the way, so anything the preview
 * cannot draw is something the published article could not draw either.
 *
 * What is NOT here: the byline, the follow button, the read-time and the view
 * count. The draft read returns no author and no counts, and a writer's own
 * name spelled from nothing would be a fabrication on the one screen whose
 * job is to show the truth.
 */
@Composable
fun PreviewScreen(doc: EditorDoc, modifier: Modifier = Modifier, onBack: () -> Unit = {}) {
    val document = remember(doc.blocks) { TiptapWriter.asDocument(doc.blocks) }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(WriteTags.PREVIEW),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(BookweenPalette.accent.copy(alpha = 0.18f))
                .statusBarsPadding()
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BookweenLabel(
                "Preview · not published yet",
                13,
                BookweenPalette.accentBright,
                FontWeight.W600,
                modifier = Modifier.weight(1f),
            )
            com.bookween.core.design.AccentAction(
                "Back to settings",
                onBack,
                tag = WriteTags.PREVIEW_BACK,
            )
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(top = 20.dp, bottom = 40.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            BasicText(
                text = ArticleText.build(
                    listOf(Inline(doc.title.ifBlank { "Untitled draft" })),
                    baseWeight = FontWeight.W700,
                ),
                style = TextStyle(
                    fontFamily = FontFamily.Default,
                    fontSize = 28.sp,
                    lineHeight = 35.sp,
                    fontWeight = FontWeight.W700,
                    letterSpacing = (-0.015).em,
                    color = BookweenPalette.text,
                ),
            )

            doc.coverImageUrl?.let { url ->
                AsyncImage(
                    model = url,
                    // The writer's own alt, or the site's fallback when it is
                    // blank — which is also the state that blocks publishing.
                    contentDescription = doc.coverImageAlt?.takeIf { it.isNotBlank() }
                        ?: "Cover image for ${doc.title}",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(16f / 9f)
                        .clip(RoundedCornerShape(BookweenForms.ControlRadius)),
                )
                doc.coverImageCredit?.takeIf { it.isNotBlank() }?.let {
                    BookweenLabel("Image: $it", 12, BookweenPalette.textFaint)
                }
            }

            // The reader's own block renderer, not a copy of it.
            ArticleBlocks(document = document)
        }
    }
}

private fun Modifier.statusBarsPadding(): Modifier =
    this.then(Modifier.padding(top = 0.dp))
