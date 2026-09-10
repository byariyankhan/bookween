package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenField
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.tokens.BookweenPalette

/** What the delete block is holding. Nothing else on this screen has state. */
data class DeleteAccountState(
    val password: String = "",
    val confirm: String = "",
    val busy: Boolean = false,
    val error: String? = null,
)

/**
 * Data & Privacy — `/settings/data-privacy`.
 *
 * What you control, then the rules, then leaving. Every row goes somewhere
 * that actually does the thing; the policy rows open the written document,
 * which the app now reads from the same source the site renders.
 *
 * Deleting is here rather than beside your password, which is the founder's
 * call and the right one: it is the last of the data controls.
 */
@Composable
fun DataPrivacyScreen(
    delete: DeleteAccountState,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onProfile: () -> Unit = {},
    onNotifications: () -> Unit = {},
    onBlocked: () -> Unit = {},
    onBookmarks: () -> Unit = {},
    onDevices: () -> Unit = {},
    onPolicy: (key: String) -> Unit = {},
    onPassword: (String) -> Unit = {},
    onConfirm: (String) -> Unit = {},
    onDelete: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.DATA_PRIVACY),
    ) {
        AccountHeader("Data & Privacy", onBack)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(horizontal = 16.dp)
                .padding(top = 8.dp, bottom = 32.dp)
                .navigationBarsPadding()
                .let { it },
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            SectionLabel("WHAT YOU CONTROL")
            ControlRow(
                "Your profile",
                "Name, photo, bio, location and interests — what other people can see.",
                AccountTags.row("control-profile"),
                onProfile,
            )
            ControlRow(
                "What we tell you about",
                "Turn off the notifications you don't want.",
                AccountTags.row("control-notifications"),
                onNotifications,
            )
            ControlRow(
                "Blocked people",
                "Who can't reach you, and undoing it.",
                AccountTags.row("control-blocked"),
                onBlocked,
            )
            ControlRow(
                "Your saved reading",
                "Private to you — nobody sees what you've bookmarked.",
                AccountTags.row("control-bookmarks"),
                onBookmarks,
            )
            // The app's own row, and the site has none: there is no
            // /settings/devices page yet. It sits HERE rather than on the hub
            // because a device is a thing that can read your messages, which
            // is a data control, and inventing a hub row the site does not
            // draw is what the parity rule is about.
            ControlRow(
                "Your devices",
                "Where your messages can be read.",
                AccountTags.DEVICES,
                onDevices,
            )

            SectionLabel("THE RULES")
            ControlRow(
                "Data & Privacy policy",
                "What is collected, what it is used for, and what is never sold.",
                AccountTags.policy("data-controls"),
            ) { onPolicy("data-controls") }
            ControlRow(
                "Privacy Policy",
                "The full policy, in detail.",
                AccountTags.policy("privacy"),
            ) { onPolicy("privacy") }
            ControlRow(
                "Security",
                "How accounts and uploaded documents are protected.",
                AccountTags.policy("security"),
            ) { onPolicy("security") }

            SectionLabel("LEAVING")
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .border(1.dp, BookweenPalette.error.copy(alpha = 0.4f), RoundedCornerShape(16.dp))
                    .background(BookweenPalette.card)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                BookweenLabel("Delete account", 15, BookweenPalette.error, FontWeight.W600)
                BookweenLabel(
                    "Permanently deletes your account and everything in it — articles, " +
                        "comments, messages, friendships, bookmarks and earnings history, " +
                        "along with the images you uploaded. This cannot be undone.",
                    13, BookweenPalette.textMuted, lineHeight = 20,
                )
                // There is no deactivate, and naming that is better than a
                // toggle that only appears to do something: a second account
                // state is one nothing in the app knows how to render.
                BookweenField(
                    label = "Your password",
                    value = delete.password,
                    onValueChange = onPassword,
                    secret = true,
                    tag = AccountTags.DELETE_PASSWORD,
                )
                BookweenField(
                    label = "Type DELETE to confirm",
                    value = delete.confirm,
                    onValueChange = onConfirm,
                    keyboardType = KeyboardType.Text,
                    tag = AccountTags.DELETE_CONFIRM,
                )
                delete.error?.let {
                    BookweenLabel(
                        it, 12, BookweenPalette.error, lineHeight = 18,
                        modifier = Modifier.testTag(AccountTags.DELETE_ERROR),
                    )
                }
                PrimaryButton(
                    label = "Delete my account",
                    busyLabel = "Deleting…",
                    busy = delete.busy,
                    enabled = delete.confirm == "DELETE" && delete.password.isNotEmpty(),
                    onClick = onDelete,
                    tag = AccountTags.DELETE_SUBMIT,
                )
            }
        }
    }
}

/** A titled row with a line of explanation under it. */
@Composable
private fun ControlRow(title: String, body: String, tag: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 60.dp)
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            BookweenLabel(title, 14, BookweenPalette.text, FontWeight.W500)
            BookweenLabel(body, 12, BookweenPalette.textMuted, lineHeight = 17)
        }
        Box(modifier = Modifier.padding(start = 12.dp)) {
            BookweenLabel("›", 16, BookweenPalette.textMuted, FontWeight.W600)
        }
    }
}
