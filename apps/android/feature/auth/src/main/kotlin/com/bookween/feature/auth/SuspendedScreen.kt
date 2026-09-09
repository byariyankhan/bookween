package com.bookween.feature.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.bookween.core.design.AccentAction
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.tokens.BookweenPalette

object SuspendedTags {
    const val SCREEN = "suspended:screen"
    const val REASON = "suspended:reason"
    const val HELP = "suspended:help"
    const val SIGN_OUT = "suspended:sign-out"
}

/**
 * Your account is suspended.
 *
 * A port of `app/(public)/suspended/page.tsx`, and reachable — which its
 * original is not. Suspending sets `user.status` and DELETES every session row
 * in the same transaction, so the page `proxy.ts` redirects to can only be
 * seen by a reader who still has a session, and suspension is precisely the
 * act of taking it away. Signing in again used to be answered
 * `FAILED_TO_CREATE_SESSION`, which says nothing.
 *
 * The server now refuses a suspended sign-in with `ACCOUNT_SUSPENDED` and the
 * reason, so this screen has something real to show, at the one moment a
 * reader can be told: the sign-in they just tried.
 *
 * There is no back gesture off it and nothing to retry. The two ways out are
 * the two the page offers — appeal, or sign out — because those are the two
 * that exist.
 */
@Composable
fun SuspendedScreen(
    modifier: Modifier = Modifier,
    reason: String? = null,
    since: String? = null,
    onHelp: () -> Unit = {},
    onSignOut: () -> Unit = {},
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .systemBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 32.dp)
            .testTag(SuspendedTags.SCREEN),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 420.dp)
                .fillMaxWidth()
                .clip(RoundedCornerShape(BookweenForms.CardRadius))
                .background(BookweenPalette.surface)
                .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.CardRadius))
                .padding(32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            BookweenLabel(
                "Your account is suspended", 24, BookweenPalette.text, FontWeight.W700,
                lineHeight = 32, align = TextAlign.Center,
            )

            // The date clause disappears when nothing was recorded, and the
            // sentence has to read without it — which is why it is built here
            // rather than assembled from two labels.
            BookweenLabel(
                buildString {
                    append("This account can't be used while it's suspended")
                    if (since != null) append(" (since $since)")
                    append(".")
                },
                14, BookweenPalette.textMuted, lineHeight = 24, align = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )

            // What staff actually wrote. Left-aligned inside a bordered panel,
            // because it is a quotation rather than part of the page's voice —
            // and because a suspension a reader cannot understand is a support
            // ticket waiting to happen.
            if (!reason.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                        .background(BookweenPalette.canvas)
                        .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.ControlRadius))
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                        .testTag(SuspendedTags.REASON),
                ) {
                    BookweenLabel(reason, 14, BookweenPalette.body, lineHeight = 24)
                }
            }

            BookweenLabel(
                "If you believe this was a mistake, contact us through Help & Support and we'll review it.",
                14, BookweenPalette.textMuted, lineHeight = 24, align = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
            AccentAction("Help & Support", onHelp, size = 14, tag = SuspendedTags.HELP)

            PrimaryButton(
                label = "Log out",
                onClick = onSignOut,
                tag = SuspendedTags.SIGN_OUT,
                modifier = Modifier.padding(top = 12.dp),
            )
        }
    }
}
