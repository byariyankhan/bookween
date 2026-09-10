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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.design.WriterBadge
import com.bookween.core.model.Money
import com.bookween.core.model.SiteTime
import com.bookween.core.network.MembershipDto
import com.bookween.core.network.MembershipsDto
import com.bookween.tokens.BookweenPalette

object MembershipsTags {
    const val SCREEN = "memberships:screen"
    const val EMPTY = "memberships:empty"
    const val SKELETON = "memberships:skeleton"
    const val ACTIVE = "memberships:active"
    const val TOTAL = "memberships:total"
    const val RENEWAL = "memberships:renewal"
    const val EXPLORE = "memberships:explore"
    fun filter(name: String) = "memberships:filter:$name"
    fun row(id: String) = "memberships:row:$id"
}

/**
 * My Memberships — the page at `/memberships`.
 *
 * Three stats, the list with its filter, the note, and the way back out to
 * find more writers. The arithmetic behind the stats is the server's, not
 * this screen's: two clients computing what someone pays separately is how
 * the site and the app come to disagree about it.
 *
 * Nobody can buy a membership yet — there is no payment provider — so most
 * accounts see the empty state, and it says the real reason rather than
 * "check back soon".
 */
@Composable
fun MembershipsScreen(
    data: MembershipsDto,
    modifier: Modifier = Modifier,
    /**
     * True until the summary answers.
     *
     * Without it this screen drew three real-looking figures — ACTIVE 0,
     * MONTHLY TOTAL $0, NEXT RENEWAL — over an empty state saying nobody is
     * supported, for as long as the request took. All four were claims about
     * the account that nothing had established.
     */
    loading: Boolean = false,
    onBack: () -> Unit = {},
    onOpen: (MembershipDto) -> Unit = {},
    onExplore: () -> Unit = {},
) {
    var filter by remember { mutableStateOf("all") }
    val visible = data.memberships.filter { filter == "all" || it.status == filter }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(MembershipsTags.SCREEN),
    ) {
        AccountHeader("My Memberships", onBack)
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 20.dp, bottom = 40.dp),
        ) {
            BookweenLabel("Writers you currently support", 13, BookweenPalette.textMuted)

            if (loading) {
                MembershipsSkeleton(Modifier.padding(top = 16.dp))
                return@Column
            }

            Row(
                modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Stat("ACTIVE", data.activeCount.toString(), MembershipsTags.ACTIVE, Modifier.weight(1f))
                Stat(
                    "MONTHLY TOTAL",
                    Money.usd(data.monthlyTotalUsdCents) + "/mo",
                    MembershipsTags.TOTAL,
                    Modifier.weight(1f),
                )
                Stat(
                    "NEXT RENEWAL",
                    // An em dash, not a guessed date: with no billing periods
                    // yet there is nothing that renews, and a plausible day
                    // here would be the one number nobody could check.
                    SiteTime.parse(data.nextRenewalAt)?.let { SiteTime.dayMonth(it) } ?: "—",
                    MembershipsTags.RENEWAL,
                    Modifier.weight(1f),
                )
            }

            if (data.memberships.isEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 24.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(BookweenPalette.card)
                        .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
                        .padding(24.dp)
                        .testTag(MembershipsTags.EMPTY),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(
                        painter = painterResource(BookweenIcons.crown),
                        contentDescription = null,
                        tint = BookweenPalette.textMuted,
                        modifier = Modifier.size(24.dp),
                    )
                    BookweenLabel(
                        "You aren't supporting any writers yet",
                        14, BookweenPalette.text, FontWeight.W600, align = TextAlign.Center,
                        modifier = Modifier.padding(top = 12.dp),
                    )
                    BookweenLabel(
                        "Memberships aren't open yet. When they are, a writer you join will " +
                            "show up here with what you pay each month.",
                        13, BookweenPalette.textMuted, lineHeight = 20, align = TextAlign.Center,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                }
            } else {
                BookweenLabel(
                    "YOUR MEMBERSHIPS", 11, BookweenPalette.textMuted, FontWeight.W700,
                    modifier = Modifier.padding(top = 24.dp),
                )
                Row(
                    modifier = Modifier.padding(top = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    for (option in listOf("all", "active", "canceled")) {
                        val count =
                            if (option == "all") data.memberships.size
                            else data.memberships.count { it.status == option }
                        FilterPill(
                            "${option.replaceFirstChar { it.uppercase() }} $count",
                            active = filter == option,
                            // A filter that hides nothing is worse than none,
                            // so an option that would empty the list is dead
                            // rather than offered.
                            enabled = count > 0,
                            tag = MembershipsTags.filter(option),
                        ) { filter = option }
                    }
                }

                Column(
                    modifier = Modifier.padding(top = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    if (visible.isEmpty()) {
                        BookweenLabel(
                            "Nothing here under that filter.",
                            13, BookweenPalette.textMuted, align = TextAlign.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(BookweenPalette.card)
                                .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
                                .padding(vertical = 24.dp),
                        )
                    }
                    for (item in visible) MembershipRow(item, onOpen)
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 16.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(BookweenPalette.accent.copy(alpha = 0.08f))
                        .border(1.dp, BookweenPalette.accent.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                        .padding(14.dp),
                ) {
                    BookweenLabel(
                        "Manage each membership separately", 12, BookweenPalette.text, FontWeight.W600,
                    )
                    BookweenLabel(
                        "Open a writer to see when it renews, what you pay, and to cancel that " +
                            "membership on its own.",
                        10, BookweenPalette.textMuted, lineHeight = 15,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                }
            }

            Box(modifier = Modifier.padding(top = 20.dp)) {
                PrimaryButton(
                    "Explore more writers",
                    onClick = onExplore,
                    tag = MembershipsTags.EXPLORE,
                )
            }
            BookweenLabel(
                "Each writer sets their own membership price.",
                10, BookweenPalette.textMuted, align = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().padding(top = 12.dp),
            )
        }
    }
}

@Composable
private fun MembershipRow(item: MembershipDto, onOpen: (MembershipDto) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(BookweenPalette.card)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
            // A writer with no profile code has nowhere to open, so the row
            // is not a tap target rather than a tap that goes nowhere.
            .clickable(enabled = item.writerCode != null) { onOpen(item) }
            .padding(12.dp)
            .testTag(MembershipsTags.row(item.id)),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(BookweenPalette.accent.copy(alpha = 0.35f)),
            contentAlignment = Alignment.Center,
        ) {
            if (item.writerImage != null) {
                AsyncImage(
                    model = item.writerImage,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.size(40.dp).clip(CircleShape),
                )
            } else {
                BookweenLabel(
                    item.writerName.take(1).ifBlank { "?" }, 13, BookweenPalette.text, FontWeight.W600,
                )
            }
        }
        Column(modifier = Modifier.weight(1f)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                BookweenLabel(
                    item.writerName, 13, BookweenPalette.text, FontWeight.W600,
                    maxLines = 1, modifier = Modifier.weight(1f, fill = false),
                )
                WriterBadge(item.writerBadgeSlug, size = 14.dp)
            }
            Row(
                modifier = Modifier.padding(top = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                BookweenLabel(
                    Money.usd(item.priceUsdCents) + "/mo", 11, BookweenPalette.text, FontWeight.W700,
                )
                BookweenLabel(item.meta, 10, BookweenPalette.textMuted)
            }
        }
        if (item.writerCode != null) {
            BookweenLabel("›", 18, BookweenPalette.textMuted)
        }
    }
}

@Composable
private fun Stat(label: String, value: String, tag: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(BookweenPalette.card)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
            .padding(horizontal = 10.dp, vertical = 12.dp)
            .testTag(tag),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        BookweenLabel(label, 9, BookweenPalette.textMuted, FontWeight.W600, maxLines = 1)
        BookweenLabel(value, 19, BookweenPalette.text, FontWeight.W700, maxLines = 1)
    }
}

@Composable
private fun FilterPill(
    label: String,
    active: Boolean,
    enabled: Boolean,
    tag: String,
    onClick: () -> Unit,
) {
    BookweenLabel(
        label, 10,
        when {
            !enabled -> BookweenPalette.textMuted.copy(alpha = 0.4f)
            active -> BookweenPalette.accentContrast
            else -> BookweenPalette.textMuted
        },
        FontWeight.W600,
        modifier = Modifier
            .height(30.dp)
            .clip(RoundedCornerShape(percent = 50))
            .background(if (active) BookweenPalette.accent else BookweenPalette.surface)
            .border(
                1.dp,
                if (active) BookweenPalette.accent else BookweenPalette.border,
                RoundedCornerShape(percent = 50),
            )
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 7.dp)
            .testTag(tag),
    )
}

