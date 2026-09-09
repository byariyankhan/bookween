package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenChip
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.design.ToggleRow
import com.bookween.core.model.Languages
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.tokens.BookweenPalette

/** Everything the settings screen is holding. */
data class SettingsState(
    val bio: String = "",
    val about: String = "",
    val interests: List<String> = emptyList(),
    val languages: List<String> = emptyList(),
    val categories: List<TaxonomyEntryDto> = emptyList(),
    val muted: List<String> = emptyList(),
    val email: String = "",
    val saving: Boolean = false,
    val saved: Boolean = false,
    val error: String? = null,
)

/**
 * What a reader may change about themselves.
 *
 * Everything here writes through `PATCH /api/user/profile`, one field at a
 * time — the endpoint's own design, and what lets this screen and the three
 * onboarding steps share it without either resending what the other set.
 *
 * Deliberately NOT here, and each for a reason: the email address (changing
 * it is a two-step OTP flow of its own and belongs on its own screen rather
 * than half-built inside this one); the membership price (that is the
 * monetization surface, which the app does not have); and anything about
 * deleting an account, which this product has no endpoint for at all.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsScreen(
    state: SettingsState,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onBio: (String) -> Unit = {},
    onAbout: (String) -> Unit = {},
    onSave: () -> Unit = {},
    onInterest: (String) -> Unit = {},
    onLanguage: (String) -> Unit = {},
    onMute: (String) -> Unit = {},
    onDevices: () -> Unit = {},
    onSignOut: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.SETTINGS),
    ) {
        AccountHeader("Settings", onBack)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 32.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            SectionLabel("ABOUT YOU")
            FieldLabel("Bio")
            TextArea(
                value = state.bio,
                onValueChange = onBio,
                placeholder = "A line about you, shown under your name.",
                maxLength = MAX_BIO,
                tag = AccountTags.SETTINGS_BIO,
                minHeight = 72.dp,
            )
            FieldLabel("About")
            TextArea(
                value = state.about,
                onValueChange = onAbout,
                placeholder = "The longer version, on your profile.",
                maxLength = MAX_ABOUT,
                tag = AccountTags.SETTINGS_ABOUT,
            )
            state.error?.let {
                BookweenLabel(
                    it,
                    12,
                    BookweenPalette.error,
                    lineHeight = 18,
                    modifier = Modifier.testTag(AccountTags.SETTINGS_ERROR),
                )
            }
            if (state.saved) {
                BookweenLabel(
                    "Saved.",
                    12,
                    BookweenPalette.online,
                    modifier = Modifier.testTag(AccountTags.SETTINGS_SAVED),
                )
            }
            PrimaryButton(
                label = "Save",
                busyLabel = "Saving…",
                busy = state.saving,
                onClick = onSave,
                tag = AccountTags.SETTINGS_SAVE,
            )

            Divider()
            SectionLabel("WHAT YOU READ")
            BookweenLabel(
                "Your interests shape the feed. Between one and six.",
                12,
                BookweenPalette.textMuted,
                lineHeight = 18,
            )
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (category in state.categories) {
                    val selected = category.slug in state.interests
                    BookweenChip(
                        label = category.label,
                        selected = selected,
                        // The server refuses more than six, so a seventh is
                        // not selectable rather than selectable and refused.
                        enabled = selected || state.interests.size < MAX_INTERESTS,
                        onClick = { onInterest(category.slug) },
                        tag = AccountTags.interest(category.slug),
                    )
                }
            }

            SectionLabel("LANGUAGES YOU READ")
            BookweenLabel(
                // Said plainly because it is a hard filter, not a preference:
                // an article in a language nobody ticked never reaches the
                // feed at all.
                "The feed only shows articles in the languages you pick.",
                12,
                BookweenPalette.textMuted,
                lineHeight = 18,
            )
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for ((id, label) in Languages.ALL) {
                    BookweenChip(
                        label = label,
                        selected = id in state.languages,
                        onClick = { onLanguage(id) },
                        tag = AccountTags.language(id),
                    )
                }
            }

            Divider()
            SectionLabel("NOTIFICATIONS")
            for ((type, copy) in MUTABLE_NOTIFICATIONS) {
                ToggleRow(
                    label = copy.first,
                    body = copy.second,
                    // Stored as MUTED, drawn as ON: a reader reads a switch as
                    // "am I told about this", not as "is this suppressed".
                    on = type !in state.muted,
                    tag = AccountTags.mute(type),
                    onToggle = { onMute(type) },
                )
            }
            BookweenLabel(
                // The honest limit of this screen, said once: a decision about
                // your account always reaches you.
                "Decisions about your account — verification, reports, removed " +
                    "content — always reach you and cannot be switched off.",
                12,
                BookweenPalette.textMuted,
                lineHeight = 18,
            )

            Divider()
            SectionLabel("YOUR THINGS")
            // My Drafts and Friends were here because the app had no account
            // menu and they had to live SOMEWHERE. They live where the site
            // puts them now, and a control in two places is two places to
            // keep in step.
            LinkRow(
                "Your devices",
                AccountTags.SETTINGS_DEVICES,
                onDevices,
                detail = "Where your messages can be read.",
            )

            Divider()
            if (state.email.isNotBlank()) {
                BookweenLabel("Signed in as ${state.email}", 12, BookweenPalette.textMuted)
            }
            LinkRow("Sign out", AccountTags.SIGN_OUT, onSignOut)
        }
    }
}

@Composable
private fun Divider() {
    HorizontalDivider(
        modifier = Modifier.padding(vertical = 4.dp),
        thickness = 1.dp,
        color = BookweenPalette.border,
    )
}

/** The server's own caps, refused with a sentence if exceeded. */
internal const val MAX_BIO = 500
internal const val MAX_ABOUT = 3000
internal const val MAX_INTERESTS = 6

/**
 * The five notifications a reader may switch off, and what each is called.
 *
 * Shorter than the full set on purpose, and the server enforces the same
 * list: everything here is somebody being sociable at you. What is missing is
 * everything that is a DECISION about your account, and a switch that hid
 * those would be a switch for losing your own bad news.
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
