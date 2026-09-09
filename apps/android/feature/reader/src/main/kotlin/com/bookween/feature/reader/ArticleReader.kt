package com.bookween.feature.reader

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import coil3.compose.AsyncImage
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.text.BasicText
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.model.TiptapDocument
import com.bookween.core.model.TiptapNode
import com.bookween.tokens.BookweenPalette
import com.bookween.tokens.BookweenProse
import com.bookween.tokens.ProseStyle

/**
 * An article, in Bookween's typography, laid out for Android.
 *
 * The founder's rule (README, 2026-09-09) draws the line this file sits on: the
 * web is the source of truth for the product's IDENTITY — colour, hierarchy,
 * typographic roles — and is NOT to be reproduced pixel for pixel. So every
 * type and colour value here comes from [BookweenProse] and [BookweenPalette],
 * which are generated out of the site's own compiled CSS, while the things that
 * belong to the platform — insets, touch targets, scrolling — follow Android.
 *
 * Where a value is not in the generated tokens it is quoted from `globals.css`
 * in a comment beside it, so the next person can check it rather than trust it.
 */

/** Body: `.prose-editor` at the mobile breakpoint — 18px, line-height 1.75. */
private val BodySize = 18.sp
private val BodyLineHeight = 31.5.sp // 18 x 1.75

/**
 * CSS keeps the half-leading above the first line and below the last; Compose
 * trims both by default (`LineHeightStyle.Default` is Proportional/Both). Left
 * alone, every block would sit tighter than the web's and the whole article
 * would drift upward against it.
 */
private val WebLineHeight = LineHeightStyle(
    alignment = LineHeightStyle.Alignment.Center,
    trim = LineHeightStyle.Trim.None,
)

@Composable
fun ArticleReader(
    document: TiptapDocument,
    modifier: Modifier = Modifier,
    contentPadding: PaddingValues = PaddingValues(0.dp),
) {
    // Scrolling and insets are the platform's, not the web's.
    //
    // `contentPadding` is how the screen hands down the system bars: an article
    // must scroll UNDER the status bar rather than stopping short of it, so the
    // insets are consumed as padding on the scrolling content and never as a
    // margin on the container. That is Android's edge-to-edge convention, and
    // it is the reason this takes PaddingValues instead of applying
    // WindowInsets itself — a component that decides its own insets cannot be
    // placed inside a Scaffold that has already accounted for them.
    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(BookweenPalette.canvas)
            .verticalScroll(rememberScrollState())
            .padding(contentPadding)
            // The article's own gutter. 16dp is both the web's px-4 and
            // Material's default margin, so nothing is given up here.
            .padding(horizontal = 16.dp),
    ) {
        ArticleBlocks(document)
    }
}

/**
 * The blocks alone — no scrolling, no gutter, no insets.
 *
 * [ArticleScreen] draws a title, a writer and a cover above these and has to
 * scroll all of it as one column, so the body cannot own the scroll. Kept
 * separate rather than parameterised: a composable that sometimes scrolls is a
 * composable someone will nest inside another scroll by accident.
 *
 * Public because the WRITE preview needs it for the same reason and from
 * another module: a preview that laid its body out differently from the
 * published article would not be a preview of anything.
 */
@Composable
fun ArticleBlocks(document: TiptapDocument) {
    document.blocks.forEachIndexed { index, block ->
        Block(block, isFirst = index == 0)
    }
}

@Composable
private fun Block(node: TiptapNode, isFirst: Boolean) {
    when (node) {
        is TiptapNode.Paragraph -> Paragraph(node.content)

        is TiptapNode.Heading -> Heading(node, isFirst)

        is TiptapNode.Blockquote -> Blockquote(node)

        is TiptapNode.BulletList ->
            node.items.forEachIndexed { i, item -> ListRow("•", item, isLast = i == node.items.lastIndex) }

        is TiptapNode.OrderedList ->
            node.items.forEachIndexed { i, item ->
                ListRow("${node.start + i}.", item, isLast = i == node.items.lastIndex)
            }

        is TiptapNode.CodeBlock -> CodeBlock(node)

        is TiptapNode.Image -> ArticleImage(node)

        TiptapNode.HorizontalRule -> Rule()

        // A node type this build does not know still shows its words. See
        // TiptapParser: the phone is always some versions behind the writer.
        is TiptapNode.Unknown -> Paragraph(listOf(Inline(node.text)))
    }
}

@Composable
private fun Paragraph(content: List<Inline>) {
    BasicText(
        text = ArticleText.build(content),
        style = bodyStyle(),
        // `.prose-editor p { margin-bottom: 26px }`, on EVERY paragraph
        // including the last — on the web that last margin escapes the wrapper
        // and is part of the gap under the article. Arrangement.spacedBy would
        // put the space only between paragraphs and lose it.
        modifier = Modifier.padding(bottom = BookweenProse.proseP.marginBottom ?: 0.dp),
    )
}

@Composable
private fun Heading(node: TiptapNode.Heading, isFirst: Boolean) {
    // h4-h6 are not styled by .prose-editor, so they inherit h3's treatment
    // rather than silently rendering as body text.
    val prose: ProseStyle = when (node.level) {
        1 -> BookweenProse.proseH1
        2 -> BookweenProse.proseH2
        else -> BookweenProse.proseH3
    }
    val size = prose.fontSize ?: BodySize
    BasicText(
        text = ArticleText.build(node.content, baseWeight = prose.fontWeight ?: FontWeight.W700),
        style = TextStyle(
            fontFamily = FontFamily.Default,
            fontSize = size,
            lineHeight = size * (prose.lineHeightRatio ?: 1.25f),
            fontWeight = prose.fontWeight,
            letterSpacing = prose.letterSpacing ?: androidx.compose.ui.unit.TextUnit.Unspecified,
            color = BookweenPalette.text,
            lineHeightStyle = WebLineHeight,
        ),
        modifier = Modifier.padding(
            // `.prose-editor h1:first-child` and friends set margin-top: 0 —
            // a heading that opens the article does not push it down.
            top = if (isFirst) 0.dp else prose.marginTop ?: 0.dp,
            bottom = prose.marginBottom ?: 0.dp,
        ),
    )
}

@Composable
private fun Blockquote(node: TiptapNode.Blockquote) {
    // globals.css: border-left 3px solid accent-bright; padding-left 20px;
    // margin 32px 0; colour stays --color-text, NOT muted and NOT italic —
    // a pulled quote is meant to be read.
    Column(modifier = Modifier.padding(vertical = 32.dp)) {
        // IntrinsicSize.Min is what makes the rule as tall as the text beside
        // it: the Row measures its tallest child first, and fillMaxHeight then
        // stretches the rule to that.
        //
        // The first version of this computed a height from the NUMBER OF BLOCKS
        // in the quote — `content.size * 32.dp` — and carried a comment
        // claiming it was measured from the content and grew with font scale.
        // It was neither. It ignored how much text each block held, and it was
        // fixed dp beside text in sp, so a reader with the system font turned up
        // got a quote running on past the rule that marks it. The test at 2x is
        // what caught it.
        androidx.compose.foundation.layout.Row(
            modifier = Modifier.height(androidx.compose.foundation.layout.IntrinsicSize.Min),
        ) {
            Box(
                Modifier
                    .width(3.dp)
                    .fillMaxHeight()
                    .testTag(ReaderTags.QUOTE_RULE)
                    .background(BookweenPalette.accentBright),
            )
            Column(
                modifier = Modifier
                    .padding(start = 20.dp)
                    .testTag(ReaderTags.QUOTE_BODY),
            ) {
                node.content.forEach { Block(it, isFirst = true) }
            }
        }
    }
}

@Composable
private fun ListRow(marker: String, item: TiptapNode.ListItem, isLast: Boolean) {
    // `.prose-editor ul/ol { padding-left: 26px }` and `li { margin-bottom: 8px }`.
    androidx.compose.foundation.layout.Row(
        modifier = Modifier.padding(start = 26.dp, bottom = if (isLast) 26.dp else 8.dp),
    ) {
        BasicText(text = marker, style = bodyStyle(), modifier = Modifier.width(24.dp))
        Column { item.content.forEach { Block(it, isFirst = true) } }
    }
}

@Composable
private fun CodeBlock(node: TiptapNode.CodeBlock) {
    // globals.css pre: background surface, padding 16, radius 10 (radius-control),
    // font-size 14, monospace. Bengali does not appear in code, so this is the
    // one place that does not need the script split.
    Box(
        Modifier
            .fillMaxWidth()
            .padding(bottom = 26.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(BookweenPalette.surface)
            .padding(16.dp),
    ) {
        BasicText(
            text = node.code,
            style = TextStyle(
                fontFamily = FontFamily.Monospace,
                fontSize = 14.sp,
                lineHeight = 24.5.sp, // 14 x 1.75, inherited from the body
                color = BookweenPalette.body,
                lineHeightStyle = WebLineHeight,
            ),
        )
    }
}

@Composable
private fun Rule() {
    // No .prose-editor rule for hr, so it takes the border colour every other
    // divider in the product uses.
    Box(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 32.dp)
            .height(1.dp)
            .background(BookweenPalette.border),
    )
}

@Composable
private fun ArticleImage(node: TiptapNode.Image) {
    // globals.css: `.prose-editor img { margin: 32px 0; border-radius: var(--radius-card) }`.
    //
    // The aspect ratio comes from the document when the editor recorded one, so
    // the box is the right shape BEFORE the bytes arrive and the article does
    // not jump when they do. Without one, 1.78 — the ratio the web's own cover
    // image uses.
    // Bound to locals: `width` and `height` come from another module, so Kotlin
    // will not smart-cast the nullable properties themselves.
    val width = node.width
    val height = node.height
    val ratio = if (width != null && height != null && height > 0) {
        width.toFloat() / height.toFloat()
    } else {
        1.78f
    }
    AsyncImage(
        model = node.src,
        // Alt text is what a screen reader announces. Null would tell Talkback
        // this image is decorative, which an article's illustration is not.
        contentDescription = node.alt,
        contentScale = ContentScale.Crop,
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 32.dp)
            .aspectRatio(ratio)
            .clip(RoundedCornerShape(12.dp))
            .background(BookweenPalette.surface)
            .testTag(ReaderTags.ARTICLE_IMAGE),
    )
}

@Composable
private fun bodyStyle(): TextStyle = TextStyle(
    // Left unspecified on purpose: ArticleText sets the family per script run,
    // and a family set here would win over nothing but would hide that.
    fontFamily = FontFamily.Default,
    fontSize = BodySize,
    lineHeight = BodyLineHeight,
    fontWeight = FontWeight.W400,
    color = BookweenPalette.body,
    lineHeightStyle = WebLineHeight,
)
