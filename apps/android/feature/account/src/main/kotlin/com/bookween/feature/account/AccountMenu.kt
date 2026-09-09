package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.tokens.BookweenPalette

object AccountMenuTags {
    const val PANEL = "account-menu"
    const val IDENTITY = "account-menu:identity"
    const val CLOSE = "account-menu:close"
    const val WRITER_TOOLS = "account-menu:writer-tools"
    const val SIGN_OUT = "account-menu:sign-out"
    fun row(key: String) = "account-menu:$key"
}

/**
 * The account menu — `mobile-profile-popup.tsx`, row for row.
 *
 * The app had none of this. Tapping the header's avatar went straight to
 * your own profile, so Saved Articles, My Memberships, My Series, Earnings,
 * Help, Request a Feature, Report a Problem and About had no way in at all,
 * and Friends, Drafts, Settings and Log out were reachable only from inside
 * Settings. Twelve rows on the site, four of them reachable here.
 *
 * A panel hanging from the header over a dimmed page, not a bottom sheet —
 * what the site draws, and what puts the rows nearest the avatar that opened
 * them. It is rounded and bordered along the TOP only and runs to the other
 * three edges, so it reads as a surface that dropped out of the header
 * rather than a card sitting on the page.
 *
 * The header row does not scroll: the list is long enough to scroll on a
 * short phone, and a close button that scrolls out of reach is the bug the
 * site already fixed once.
 *
 * WRITER TOOLS is writer-only, as the site's own layer names have it ("Menu
 * Item / My Drafts / Writer-only"). A reader has no drafts and no earnings,
 * and showing the rows anyway sends them to a page that can only say so.
 */
@Composable
fun AccountMenu(
    name: String,
    image: String?,
    isWriter: Boolean,
    signingOut: Boolean,
    onDismiss: () -> Unit,
    onProfile: () -> Unit,
    onSaved: () -> Unit,
    onFriends: () -> Unit,
    onMemberships: () -> Unit,
    onDrafts: () -> Unit,
    onSeries: () -> Unit,
    onEarnings: () -> Unit,
    onSettings: () -> Unit,
    onHelp: () -> Unit,
    onRequestFeature: () -> Unit,
    onReportProblem: () -> Unit,
    onAbout: () -> Unit,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier.fillMaxSize()) {
        // The dim is a tap target and not a second control: the panel has a
        // real Close button, so announcing this as one too would offer the
        // same action twice. `clearAndSetSemantics` is the site's own
        // aria-hidden + tabIndex -1 on the same element.
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.5f))
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = onDismiss,
                )
                // No test tag here on purpose: `clearAndSetSemantics` wipes
                // one set inside it, and a tag that survived would be a
                // second announced control. A test taps the strip of scrim
                // above the panel, which is what a reader taps.
                .clearAndSetSemantics { },
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                // 56dp of header, then the site's own 16 of air under it.
                .padding(top = 72.dp)
                .clip(RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp))
                .background(BookweenPalette.surface)
                .testTag(AccountMenuTags.PANEL),
        ) {
            Box(
                Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border),
            )
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .clickable(onClick = onProfile)
                        .testTag(AccountMenuTags.IDENTITY),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(52.dp)
                            .clip(CircleShape)
                            .background(BookweenPalette.accent.copy(alpha = 0.35f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (image != null) {
                            AsyncImage(
                                model = image,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.size(52.dp).clip(CircleShape),
                            )
                        } else {
                            BookweenLabel(initials(name), 16, BookweenPalette.text, FontWeight.W600)
                        }
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        BookweenLabel(name, 17, BookweenPalette.text, FontWeight.W600, maxLines = 1)
                        // The one line here that names an AFFORDANCE rather
                        // than a destination: a laptop learns the header is
                        // tappable from hover, and a phone has no hover.
                        BookweenLabel(
                            "View your profile", 12, BookweenPalette.textMuted, maxLines = 1,
                            modifier = Modifier.padding(top = 2.dp),
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .border(1.dp, BookweenPalette.border, CircleShape)
                        .clickable(onClick = onDismiss)
                        .testTag(AccountMenuTags.CLOSE),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        painter = painterResource(BookweenIcons.close),
                        contentDescription = "Close profile menu",
                        tint = BookweenPalette.textMuted,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 12.dp)
                    .navigationBarsPadding(),
            ) {
                Rule()
                MenuRow("Saved Articles", BookweenIcons.bookmark, "saved", onSaved)
                MenuRow("Friends", BookweenIcons.users, "friends", onFriends)
                MenuRow("My Memberships", BookweenIcons.crown, "memberships", onMemberships)

                if (isWriter) {
                    Rule()
                    BookweenLabel(
                        "WRITER TOOLS", 10, BookweenPalette.textFaint, FontWeight.W600,
                        modifier = Modifier
                            .padding(horizontal = 4.dp, vertical = 6.dp)
                            .testTag(AccountMenuTags.WRITER_TOOLS),
                    )
                    MenuRow("My Drafts", BookweenIcons.pencil, "drafts", onDrafts)
                    MenuRow("My Series", BookweenIcons.openBook, "series", onSeries)
                    MenuRow("Earnings", BookweenIcons.monetization, "earnings", onEarnings)
                }

                Rule()
                MenuRow("Settings", BookweenIcons.gear, "settings", onSettings)

                Rule()
                MenuRow("Help & Support", BookweenIcons.helpCircle, "help", onHelp)
                MenuRow("Request a Feature", BookweenIcons.lightbulb, "request", onRequestFeature)
                MenuRow("Report a Problem", BookweenIcons.flag, "report", onReportProblem)
                MenuRow("About Bookween", BookweenIcons.infoCircle, "about", onAbout)

                Rule()
                MenuRow(
                    // The label says what is happening rather than the row
                    // vanishing, so the menu never loses its floor.
                    if (signingOut) "Logging out..." else "Log out",
                    BookweenIcons.logOut,
                    "sign-out",
                    onSignOut,
                    tint = BookweenPalette.error,
                    enabled = !signingOut,
                    tag = AccountMenuTags.SIGN_OUT,
                )
            }
        }
    }
}

/** 44dp of row: the site's `h-11`, which is also the touch target. */
@Composable
private fun MenuRow(
    title: String,
    icon: Int,
    key: String,
    onClick: () -> Unit,
    tint: Color = BookweenPalette.textMuted,
    enabled: Boolean = true,
    tag: String = AccountMenuTags.row(key),
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(44.dp)
            .clip(RoundedCornerShape(10.dp))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 4.dp)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Icon(
            painter = painterResource(icon),
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(20.dp),
        )
        BookweenLabel(
            title, 14,
            if (tint == BookweenPalette.error) BookweenPalette.error else BookweenPalette.text,
            FontWeight.W600,
            modifier = Modifier.weight(1f), maxLines = 1,
        )
        Icon(
            painter = painterResource(BookweenIcons.chevronRight),
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(16.dp),
        )
    }
}

@Composable
private fun Rule() {
    Box(
        Modifier
            .padding(vertical = 6.dp)
            .fillMaxWidth()
            .height(1.dp)
            .background(BookweenPalette.border),
    )
}

/** The first letter of each of the first two words, as everywhere else. */
private fun initials(name: String): String =
    name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }.take(2)
        .joinToString("") { it.take(1) }
        .ifEmpty { "?" }
