package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.model.Languages
import com.bookween.tokens.BookweenPalette

/** What the hub's rows show on their right-hand side. */
data class SettingsState(
    val name: String = "",
    val email: String = "",
    val image: String? = null,
    /** Null until the profile answers — the row shows an ellipsis, not "Not set". */
    val languages: List<String>? = null,
    val interests: List<String>? = null,
)

/**
 * Settings — `settings-hub.tsx`, row for row.
 *
 * Four groups and seventeen rows, in the site's order and with the site's
 * values on the right. It replaced a single long screen that edited the bio,
 * the interests, the languages and the notification switches all at once and
 * had nothing else: none of the Privacy, Data or policy rows existed here, and
 * the two that did — "Your devices" and "Sign out" — are not on the site's hub
 * at all. That is what the founder's two screenshots of bookween.com/settings
 * are about, and this is the answer to them.
 *
 * "Sign out" is gone from here on purpose. The site's hub has no such row: it
 * lives in the account menu, which the app now has too, and a control in two
 * places is two places to keep in step.
 *
 * "Your devices" is gone for a different reason, and the difference matters:
 * the SITE has no device screen yet. The app's one is still reachable — from
 * Data & Privacy, where it belongs — and it is not invented into a hub row the
 * site does not draw.
 *
 * The Support group the site marks `desktopOnly` is not here either. On mobile
 * those three rows live in the account menu, which is the founder's own earlier
 * navigation call, and the app follows the mobile web because that is the rule.
 */
@Composable
fun SettingsScreen(
    state: SettingsState,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onEditProfile: () -> Unit = {},
    onAccount: () -> Unit = {},
    onLanguage: () -> Unit = {},
    onInterests: () -> Unit = {},
    onNotifications: () -> Unit = {},
    onBlocked: () -> Unit = {},
    onDataPrivacy: () -> Unit = {},
    onPolicy: (key: String) -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.SETTINGS),
    ) {
        AccountHeader("Settings", onBack) {
            HeaderAvatar(state.name, state.image)
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(bottom = 24.dp)
                .navigationBarsPadding(),
        ) {
            SettingsGroup("ACCOUNT") {
                SettingsRow("Edit Profile", state.name, AccountTags.row("profile"), onEditProfile)
                SettingsRow(
                    "Email Address",
                    maskEmail(state.email),
                    AccountTags.row("email"),
                    onAccount,
                )
                // Eight asterisks, exactly as the site draws them: the row says
                // there IS a password without saying anything about it.
                SettingsRow("Password", "********", AccountTags.row("password"), onAccount)
            }

            SettingsGroup("PREFERENCES") {
                SettingsRow(
                    "Language",
                    languageLabel(state.languages),
                    AccountTags.row("language"),
                    onLanguage,
                )
                SettingsRow(
                    "Interests",
                    interestsLabel(state.interests),
                    AccountTags.row("interests"),
                    onInterests,
                )
                SettingsRow("Notifications", null, AccountTags.row("notifications"), onNotifications)
            }

            SettingsGroup("PRIVACY & SECURITY") {
                SettingsRow("Blocked Users", null, AccountTags.row("blocked"), onBlocked)
                SettingsRow("Data & Privacy", null, AccountTags.row("data-privacy"), onDataPrivacy)
                for (row in PRIVACY_POLICY_ROWS) {
                    SettingsRow(row.second, null, AccountTags.policy(row.first)) { onPolicy(row.first) }
                }
            }

            SettingsGroup("POLICIES & STANDARDS") {
                for (row in POLICY_ROWS) {
                    SettingsRow(row.second, null, AccountTags.policy(row.first)) { onPolicy(row.first) }
                }
            }
        }
    }
}

/**
 * The four documents the site files under Privacy & Security rather than
 * Policies, keyed by the last segment of their own route.
 *
 * A key rather than a title, because the title is the document's own and comes
 * back with it — these strings are the site's row labels, which are shorter
 * ("Security" for "Security & Account Protection") and are the site's choice.
 */
internal val PRIVACY_POLICY_ROWS = listOf(
    "terms" to "Terms of Service",
    "privacy" to "Privacy Policy",
    "data-controls" to "Your Data & Controls",
    "security" to "Security",
)

/**
 * The eight documents the site files under /policies, in its own order.
 *
 * Keyed by the last segment of each route, which is what the endpoint takes
 * and what a deep link carries.
 */
internal val POLICY_ROWS = listOf(
    "verification" to "Verification Policy",
    "community-guidelines" to "Community Guidelines",
    "publishing-standards" to "Content & Publishing Standards",
    "moderation" to "Moderation Policy",
    "copyright" to "Copyright & Intellectual Property",
    "appeals" to "Appeals & Enforcement",
    "advertising" to "Advertising & Sponsored Content",
    "monetization" to "Monetization Policy",
)

/** A group of rows under a small caps heading. */
@Composable
private fun SettingsGroup(title: String, content: @Composable () -> Unit) {
    Column(modifier = Modifier.fillMaxWidth().padding(top = 20.dp)) {
        BookweenLabel(
            title,
            11,
            BookweenPalette.textMuted,
            FontWeight.W600,
            letterSpacing = 0.12f,
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 0.dp).padding(bottom = 8.dp),
        )
        content()
        Box(
            Modifier
                .padding(top = 20.dp)
                .fillMaxWidth()
                .height(1.dp)
                .background(BookweenPalette.border),
        )
    }
}

/** 48dp, label, optional value, chevron — the site's `h-12` row. */
@Composable
private fun SettingsRow(label: String, value: String?, tag: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(48.dp)
            .clickable(onClick = onClick)
            .padding(horizontal = 20.dp)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        BookweenLabel(label, 14, BookweenPalette.text, modifier = Modifier.weight(1f), maxLines = 1)
        value?.let {
            BookweenLabel(
                it, 13, BookweenPalette.textMuted, maxLines = 1,
                modifier = Modifier.weight(1f, fill = false),
            )
        }
        Icon(
            painter = painterResource(BookweenIcons.chevronRight),
            contentDescription = null,
            tint = BookweenPalette.textMuted,
            modifier = Modifier.size(16.dp),
        )
    }
}

/** The header's own avatar, with the online dot the site draws on it. */
@Composable
private fun HeaderAvatar(name: String, image: String?) {
    Box(contentAlignment = Alignment.BottomEnd) {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .background(BookweenPalette.accent.copy(alpha = 0.35f)),
            contentAlignment = Alignment.Center,
        ) {
            if (image != null) {
                AsyncImage(
                    model = image,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.size(32.dp).clip(CircleShape),
                )
            } else {
                BookweenLabel(initialsOf(name), 11, BookweenPalette.text, FontWeight.W600)
            }
        }
        // You are looking at your own settings, so you are online. The site
        // hardcodes `isOnline` here for the same reason.
        Box(
            modifier = Modifier
                .size(9.dp)
                .clip(CircleShape)
                .background(BookweenPalette.chrome),
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.size(7.dp).clip(CircleShape).background(BookweenPalette.online))
        }
    }
}

/**
 * The address, shown the way the site shows it: the first three characters,
 * then asterisks, then the domain. Never fewer than three asterisks, so a
 * two-letter local part does not become a nearly complete address.
 */
internal fun maskEmail(email: String): String {
    val at = email.indexOf('@')
    if (at <= 0) return email
    val local = email.take(at)
    val visible = local.take(3)
    return visible + "*".repeat(maxOf(3, local.length - visible.length)) + email.substring(at)
}

/**
 * The languages row: the site's short names, comma-separated.
 *
 * `Languages.ALL` labels carry the English name in brackets — "বাংলা
 * (Bengali)" — and a row four of those wide would be unreadable, so the
 * bracket is dropped, which is exactly what `settings-summary.ts` does.
 */
internal fun languageLabel(languages: List<String>?): String = when {
    languages == null -> "…"
    languages.isEmpty() -> "Not set"
    else -> languages.joinToString(", ") { id ->
        Languages.ALL.firstOrNull { it.first == id }?.second?.substringBefore(" (") ?: id
    }
}

internal fun interestsLabel(interests: List<String>?): String = when {
    interests == null -> "…"
    interests.isEmpty() -> "Not set"
    else -> "${interests.size} selected"
}

/** The first letter of each of the first two words, as everywhere else. */
internal fun initialsOf(name: String): String =
    name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }.take(2)
        .joinToString("") { it.take(1) }
        .ifEmpty { "?" }
