package com.bookween.feature.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.foundation.text.BasicText
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.model.Inline
import com.bookween.tokens.BookweenPalette

object AuthTags {
    const val HEADING = "auth:heading"
    const val SUBTITLE = "auth:subtitle"
    const val SUBMIT = "auth:submit"
    const val SERVER_ERROR = "auth:server-error"
    const val FOOTER = "auth:footer"
}

/**
 * The frame every auth screen sits in.
 *
 * `AuthShell` on the web: the canvas, the brand lockup, a heading, a subtitle
 * and a centred column. Two decorative book marks sit behind it at 5-6%
 * opacity — kept, because they are the screen's only ornament and dropping
 * them would leave a plainer page than the one a reader knows.
 *
 * The column is 327dp on the web's phone breakpoint. Here it is a MAXIMUM
 * rather than a fixed width: a 327dp column on a 320dp-wide phone overflows,
 * and Android has those.
 *
 * Scrollable, which the web does not need and a phone does: five fields plus a
 * keyboard leaves nothing visible otherwise.
 */
@Composable
fun AuthShell(
    heading: String,
    subtitle: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    footer: (@Composable () -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    Box(modifier = modifier.fillMaxSize().background(BookweenPalette.canvas)) {
        Decoration()
        Column(
            modifier = Modifier
                .fillMaxSize()
                .systemBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                // 16dp, and NO width cap. It was 24dp with widthIn(max =
                // 327.dp), which are the same measurement said twice — 375
                // minus 24 twice is 327 — so on the 375dp frame the cap did
                // nothing and on every real phone it did: a 412dp device drew
                // the same 327dp column with 42dp of dead margin down each
                // side. The founder's rule is one small, consistent gutter
                // and a column that is the rest of the screen.
                .padding(horizontal = 16.dp, vertical = 32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Lockup()
                BookweenLabel(
                    heading, 20, BookweenPalette.text, FontWeight.W700,
                    Modifier.testTag(AuthTags.HEADING), lineHeight = 28,
                )
                Box(modifier = Modifier.testTag(AuthTags.SUBTITLE)) { subtitle() }
                content()
                footer?.let {
                    Row(
                        modifier = Modifier.fillMaxWidth().testTag(AuthTags.FOOTER),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                    ) { it() }
                }
            }
        }
    }
}

/** The mark and the wordmark, as the site sets them: 28x36 beside 20px bold. */
@Composable
private fun Lockup() {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Image(
            painter = painterResource(BookweenIcons.logo),
            contentDescription = null,
            colorFilter = ColorFilter.tint(BookweenPalette.text),
            modifier = Modifier.size(36.dp),
        )
        BookweenLabel("Bookween", 20, BookweenPalette.text, FontWeight.W700, lineHeight = 20)
    }
}

/**
 * The two background marks.
 *
 * Non-interactive and unlabelled — they are ornament, and a screen reader
 * announcing "book, book" before the heading would be worse than silence.
 */
@Composable
private fun Decoration() {
    Box(modifier = Modifier.fillMaxSize()) {
        Image(
            painter = painterResource(BookweenIcons.logo),
            contentDescription = null,
            colorFilter = ColorFilter.tint(BookweenPalette.text.copy(alpha = 0.06f)),
            modifier = Modifier.align(Alignment.TopStart).padding(top = 48.dp).size(width = 208.dp, height = 128.dp),
        )
        Image(
            painter = painterResource(BookweenIcons.logo),
            contentDescription = null,
            colorFilter = ColorFilter.tint(BookweenPalette.text.copy(alpha = 0.05f)),
            modifier = Modifier.align(Alignment.BottomEnd).size(width = 208.dp, height = 160.dp),
        )
    }
}

/**
 * The muted sentence under a heading, with one part at full strength.
 *
 * The site writes "We sent a 7-digit code to <b>you@example.com</b>. It is
 * good for five minutes." — the address at `--color-text` inside a
 * `--color-text-secondary` sentence. Built as one annotated string so it wraps
 * as one sentence; the per-script font spans ArticleText adds survive inside
 * the colour spans laid over them.
 */
@Composable
fun AuthSubtitle(lead: String, strong: String = "", tail: String = "") {
    val muted = SpanStyle(color = BookweenPalette.textSecondary)
    val full = SpanStyle(color = BookweenPalette.text)
    val sentence = buildAnnotatedString {
        withStyle(muted) { append(interfaceText(lead)) }
        if (strong.isNotEmpty()) withStyle(full) { append(interfaceText(strong)) }
        if (tail.isNotEmpty()) withStyle(muted) { append(interfaceText(tail)) }
    }
    BasicText(text = sentence, style = TextStyle(fontSize = 14.sp, lineHeight = 20.sp))
}

private fun interfaceText(value: String) =
    ArticleText.build(listOf(Inline(value)), pairing = BookweenFonts.Interface)
