package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenLabel
import com.bookween.core.network.PolicyDto
import com.bookween.core.network.PolicySectionDto
import com.bookween.tokens.BookweenPalette

/**
 * One written policy — what `/terms`, `/privacy`, `/data-controls`,
 * `/security` and the eight pages under `/policies` render.
 *
 * The prose is FETCHED, from `GET /api/v1/policies/{key}`. Bundling twelve
 * legal documents into an APK would mean the app states a policy the site
 * does not the first time either is edited, and the reader could not tell
 * which of the two was current.
 *
 * Ten of the settings hub's rows land here.
 */
@Composable
fun PolicyScreen(
    policy: PolicyDto?,
    modifier: Modifier = Modifier,
    error: String? = null,
    onBack: () -> Unit = {},
    onRelated: (key: String) -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.POLICY),
    ) {
        AccountHeader(policy?.title ?: "Policy", onBack)
        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(horizontal = 20.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (policy == null) {
                item {
                    BookweenLabel(
                        error ?: "Loading…",
                        13,
                        if (error != null) BookweenPalette.error else BookweenPalette.textMuted,
                        lineHeight = 20,
                        modifier = Modifier.padding(top = 24.dp),
                    )
                }
                return@LazyColumn
            }

            item {
                Column(
                    modifier = Modifier.padding(top = 20.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    BookweenLabel(
                        "BOOKWEEN POLICY", 11, BookweenPalette.accentBright, FontWeight.W600,
                        letterSpacing = 0.12f,
                    )
                    BookweenLabel(policy.title, 24, BookweenPalette.text, FontWeight.W700, lineHeight = 30)
                    // Per document, and never one date for all twelve: it is
                    // the fact a reader uses to decide whether they have
                    // already read the current terms.
                    BookweenLabel("Last updated: ${policy.updated}", 12, BookweenPalette.textMuted)
                }
            }
            items(policy.intro.size) { index ->
                Paragraph(policy.intro[index])
            }
            item {
                Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
            }
            items(policy.sections.size) { index ->
                Section(policy.sections[index])
            }
            policy.closing?.let { closing ->
                item {
                    // `border-l-2 border-accent pl-4`: the rule is as tall as
                    // the line it marks, which is what IntrinsicSize.Min
                    // measures — a fixed height would be a guess about how
                    // many lines this document's closing runs to.
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 12.dp)
                            .height(IntrinsicSize.Min),
                    ) {
                        Box(
                            Modifier
                                .width(2.dp)
                                .fillMaxHeight()
                                .background(BookweenPalette.accentBright),
                        )
                        BookweenLabel(
                            closing, 15, BookweenPalette.text, FontWeight.W600, lineHeight = 24,
                            modifier = Modifier.padding(start = 12.dp),
                        )
                    }
                }
            }
            if (policy.related.isNotEmpty()) {
                item { RelatedPolicies(policy, onRelated) }
            }
            item { Box(Modifier.height(32.dp)) }
        }
    }
}

@Composable
private fun Section(section: PolicySectionDto) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        BookweenLabel(section.heading, 17, BookweenPalette.text, FontWeight.W600, lineHeight = 24)
        for (paragraph in section.paragraphs) Paragraph(paragraph)
        for (bullet in section.bullets) {
            Row(modifier = Modifier.fillMaxWidth()) {
                BookweenLabel("•", 15, BookweenPalette.accentBright, lineHeight = 24)
                Box(Modifier.width(10.dp))
                Paragraph(bullet)
            }
        }
    }
}

/**
 * A paragraph with the site's inline links flattened to their label.
 *
 * The documents carry `[Terms of Service](/terms)` inside their prose. The
 * site draws those as links; this draws the LABEL, because a tap target
 * inside a run of text needs an annotated string and a click handler that
 * knows which of the twelve it points at — worth doing, and not worth
 * shipping half of. What must never happen is the reader seeing the
 * brackets, which is what leaving the markdown in would do.
 */
@Composable
private fun Paragraph(text: String) {
    BookweenLabel(plainText(text), 15, BookweenPalette.body, lineHeight = 26)
}

internal fun plainText(value: String): String =
    Regex("""\[([^\]]+)\]\((/[\w/-]+)\)""").replace(value) { it.groupValues[1] }

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun RelatedPolicies(policy: PolicyDto, onRelated: (String) -> Unit) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(top = 20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
        BookweenLabel("Related policies", 16, BookweenPalette.text, FontWeight.W600)
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for (related in policy.related) {
                // The KEY is not what a row asks for — the route is, because
                // that is what a deep link carries and what the endpoint
                // resolves either way.
                val slug = related.route.trimStart('/').substringAfterLast('/')
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(percent = 50))
                        .border(1.dp, BookweenPalette.border, RoundedCornerShape(percent = 50))
                        .clickable { onRelated(slug) }
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                        .testTag(AccountTags.related(related.key)),
                ) {
                    BookweenLabel(related.title, 13, BookweenPalette.textMuted)
                }
            }
        }
    }
}
