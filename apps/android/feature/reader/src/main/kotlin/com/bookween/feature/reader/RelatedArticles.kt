package com.bookween.feature.reader

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.model.PostPreviewDto
import com.bookween.tokens.BookweenPalette

/** The site's own counts: three, then seven, then back to three. */
internal const val RELATED_COLLAPSED = 3
internal const val RELATED_EXPANDED = 7

/**
 * What to read next.
 *
 * The server has been sending this list in the article response the whole
 * time, under `suggested`; the app parsed nothing from it, so an article ended
 * at its last paragraph and a reader who finished one had nowhere to go but
 * back. It is the same list the web's Related Articles rail shows, chosen by
 * `getSuggestedPosts` and filtered by the reader's own languages.
 *
 * Below 1180px the web renders this as a plain list under the comments, which
 * is every phone — so this is the mobile placement, not a shrunk-down rail.
 *
 * [card] is passed in rather than drawn here because the ONE card lives in
 * `:feature:feed`, which depends on this module; taking the dependency back
 * the other way would be a cycle. The heading, the counts and the toggle are
 * this component's, exactly as they are the web's.
 */
@Composable
fun RelatedArticles(
    posts: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    card: @Composable (PostPreviewDto) -> Unit,
) {
    if (posts.isEmpty()) return

    var expanded by remember { mutableStateOf(false) }
    val visible = posts.take(if (expanded) RELATED_EXPANDED else RELATED_COLLAPSED)
    val canToggle = posts.size > RELATED_COLLAPSED

    Column(modifier = modifier.fillMaxWidth().padding(top = 8.dp).testTag(ReaderTags.RELATED)) {
        // text-base font-bold
        BasicText(
            text = ArticleText.build(
                listOf(Inline("Related Articles")),
                pairing = BookweenFonts.Interface,
                baseWeight = FontWeight.W700,
            ),
            style = TextStyle(
                fontSize = 16.sp,
                lineHeight = 22.sp,
                fontWeight = FontWeight.W700,
                color = BookweenPalette.text,
            ),
        )
        Column(
            modifier = Modifier.padding(top = 16.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            for (post in visible) card(post)
        }
        if (canToggle) {
            BasicText(
                text = ArticleText.build(
                    listOf(Inline(if (expanded) "See less" else "See more")),
                    pairing = BookweenFonts.Interface,
                    baseWeight = FontWeight.W600,
                ),
                style = TextStyle(
                    fontSize = 14.sp,
                    lineHeight = 20.sp,
                    fontWeight = FontWeight.W600,
                    color = BookweenPalette.accent,
                    textAlign = TextAlign.Center,
                ),
                modifier = Modifier
                    .padding(top = 20.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(8.dp))
                    .clickable { expanded = !expanded }
                    .testTag(ReaderTags.RELATED_TOGGLE)
                    .padding(vertical = 10.dp),
            )
        }
    }
}
