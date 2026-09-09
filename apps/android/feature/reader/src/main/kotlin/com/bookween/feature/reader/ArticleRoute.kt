package com.bookween.feature.reader

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.ArticleDto
import com.bookween.core.model.Inline
import com.bookween.core.network.ArticleResult
import com.bookween.core.network.ArticleSource
import com.bookween.tokens.BookweenPalette

/** What the reader screen can be showing. */
sealed interface ArticleUiState {
    data object Loading : ArticleUiState
    data class Content(val article: Article) : ArticleUiState

    /**
     * Something went wrong, said in words a reader can act on.
     *
     * [retryable] is the difference between a button and an apology: a dropped
     * connection is worth trying again, a deleted article is not.
     */
    data class Error(val message: String, val retryable: Boolean) : ArticleUiState
}

/**
 * An article, fetched and drawn.
 *
 * The screen composable stays dumb — [ArticleScreen] takes an [Article] and
 * knows nothing about HTTP — so it can be tested at any state without a server,
 * and this holds the loading.
 */
@Composable
fun ArticleRoute(
    slugOrId: String,
    source: ArticleSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onShare: () -> Unit = {},
) {
    var state: ArticleUiState by remember(slugOrId) { mutableStateOf(ArticleUiState.Loading) }
    var attempt by remember(slugOrId) { mutableStateOf(0) }

    LaunchedEffect(slugOrId, attempt) {
        state = ArticleUiState.Loading
        state = source.article(slugOrId).toUiState()
    }

    when (val current = state) {
        is ArticleUiState.Content ->
            ArticleScreen(current.article, modifier = modifier, onBack = onBack, onShare = onShare)

        ArticleUiState.Loading -> Centered(modifier) {
            CircularProgressIndicator(
                color = BookweenPalette.accentBright,
                modifier = Modifier.testTag(ReaderTags.LOADING),
            )
        }

        is ArticleUiState.Error -> Centered(modifier) {
            Message(current.message)
            if (current.retryable) {
                TextButton(
                    onClick = { attempt += 1 },
                    modifier = Modifier.testTag(ReaderTags.RETRY),
                ) {
                    Message("Try again", weight = FontWeight.W600, colour = BookweenPalette.accentBright)
                }
            }
        }
    }
}

@Composable
private fun Centered(modifier: Modifier, content: @Composable () -> Unit) {
    Scaffold(modifier = modifier.fillMaxSize(), containerColor = BookweenPalette.canvas) { insets ->
        Column(
            modifier = Modifier.fillMaxSize().padding(insets).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) { content() }
    }
}

@Composable
private fun Message(
    text: String,
    weight: FontWeight = FontWeight.W400,
    colour: androidx.compose.ui.graphics.Color = BookweenPalette.textSecondary,
) {
    BasicText(
        // Through ArticleText even here: an error about a Bengali article is
        // itself often Bengali, and it deserves the Bengali face too.
        text = ArticleText.build(
            listOf(Inline(text)),
            pairing = BookweenFonts.Interface,
            baseWeight = weight,
        ),
        style = TextStyle(fontSize = 15.sp, lineHeight = 22.sp, color = colour, textAlign = TextAlign.Center),
    )
}

/**
 * What each result says to a reader.
 *
 * The wording is the point. "Something went wrong" tells someone nothing and
 * leaves them tapping; each of these says what happened and whether waiting
 * will help.
 */
internal fun ArticleResult.toUiState(): ArticleUiState = when (this) {
    is ArticleResult.Found -> ArticleUiState.Content(article.toArticle())
    ArticleResult.NotFound ->
        ArticleUiState.Error("This article isn't available.", retryable = false)
    ArticleResult.NotAuthenticated ->
        ArticleUiState.Error("Sign in to read this.", retryable = false)
    ArticleResult.NotVerified ->
        ArticleUiState.Error("Verify your email address to read this.", retryable = false)
    is ArticleResult.RateLimited -> ArticleUiState.Error(
        retryAfterSeconds?.let { "Too many requests. Try again in $it seconds." }
            ?: "Too many requests. Try again shortly.",
        retryable = true,
    )
    is ArticleResult.Offline ->
        ArticleUiState.Error("You appear to be offline.", retryable = true)
    is ArticleResult.Failed ->
        ArticleUiState.Error("Bookween couldn't load this article.", retryable = true)
}

/**
 * The wire type becomes the screen's type.
 *
 * `publishedDate` rather than `publishedAt`: the server's formatted string is
 * used until there is a locale-aware formatter, because showing a raw ISO
 * instant to a reader is worse than showing an en-US date. The instant is on
 * the DTO for when that formatter exists.
 */
internal fun ArticleDto.toArticle(): Article = Article(
    title = title,
    authorName = authorName,
    authorBadge = authorBadgeSlug,
    publishedAt = publishedDate,
    readMinutes = readMinutes,
    viewCount = viewCount,
    coverImageUrl = coverImageUrl,
    coverImageAlt = coverImageAlt,
    coverImageCredit = coverImageCredit,
    content = content,
)
