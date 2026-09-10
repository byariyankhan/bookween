package com.bookween.feature.account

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
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.ToggleRow
import com.bookween.tokens.BookweenPalette

/**
 * Notifications — `/settings/notifications`, switch for switch.
 *
 * Each toggle saves on the tap rather than behind a Save button: there is
 * nothing to review, and a settings screen that silently discards a flick
 * because you left without pressing Save is worse than one extra request.
 */
@Composable
fun NotificationPreferencesScreen(
    muted: List<String>,
    modifier: Modifier = Modifier,
    error: String? = null,
    onBack: () -> Unit = {},
    onMute: (String) -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.PREFERENCES),
    ) {
        AccountHeader("Notifications", onBack)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 32.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            BookweenLabel(
                "Choose what Bookween tells you about. Everything is on until you turn it off.",
                13, BookweenPalette.textMuted, lineHeight = 20,
            )
            for ((type, copy) in MUTABLE_NOTIFICATIONS) {
                ToggleRow(
                    label = copy.first,
                    body = copy.second,
                    // Stored as MUTED, drawn as ON: a reader reads a switch as
                    // "am I told about this", not as "is this suppressed".
                    on = type !in muted,
                    tag = AccountTags.mute(type),
                    onToggle = { onMute(type) },
                )
            }
            error?.let { BookweenLabel(it, 12, BookweenPalette.error, lineHeight = 18) }
            // Not a toggle, because it must not be one. A verification
            // decision, a moderation outcome or an earnings change is a
            // consequence for the account — a switch that hid those would be a
            // switch for losing your own bad news.
            BookweenLabel(
                "Decisions about your account always come through — verification results, " +
                    "moderation outcomes and anything that affects your earnings can't be " +
                    "turned off.",
                12, BookweenPalette.textMuted, lineHeight = 18,
            )
        }
    }
}

/**
 * The five notifications a reader may switch off, and what each is called.
 *
 * The same five `MUTABLE_NOTIFICATION_TYPES` names on the server, with
 * `NOTIFICATION_PREF_LABELS`' own words: everything here is somebody being
 * sociable at you. What is missing is everything that is a DECISION about
 * your account.
 */
internal val MUTABLE_NOTIFICATIONS: List<Pair<String, Pair<String, String>>> = listOf(
    "follow" to ("New followers" to "When someone starts following you."),
    "like" to ("Likes" to "When someone likes your article or a comment you wrote."),
    "comment" to (
        "Comments and replies" to
            "When someone comments on your article or replies to you."
        ),
    "friend_request" to ("Friend requests" to "When a reader asks to connect."),
    "friend_accept" to ("Accepted requests" to "When someone accepts your friend request."),
)
