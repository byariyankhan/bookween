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
import com.bookween.core.design.BookweenLabel
import com.bookween.core.model.Money
import com.bookween.core.model.SiteTime
import com.bookween.core.network.EarningsDto
import com.bookween.core.network.LedgerEntryDto
import com.bookween.tokens.BookweenPalette

object EarningsTags {
    const val SCREEN = "earnings:screen"
    const val AVAILABLE = "earnings:available"
    const val WITHDRAW = "earnings:withdraw"
    const val LEDGER_EMPTY = "earnings:ledger-empty"
    const val NOT_A_PUBLISHER = "earnings:not-a-publisher"
    const val SKELETON = "earnings:skeleton"
    fun entry(id: String) = "earnings:entry:$id"
}

/**
 * Earnings — the dashboard at `/monetization`.
 *
 * The one screen behind the account menu that already had its endpoint:
 * `GET /api/monetization/summary` answers the whole payload, so this reads
 * that rather than adding a second way to compute a balance. A balance is a
 * SUM over the ledger and there is exactly one place that sum is done.
 *
 * Withdrawing is not here. It is a three-screen flow — a payout account, an
 * amount, a confirmation — and no payout provider is connected, so the
 * button opens the site, disabled with its reason when the balance is short
 * exactly as the page disables it.
 */
@Composable
fun EarningsScreen(
    data: EarningsDto,
    modifier: Modifier = Modifier,
    /**
     * True until `/api/monetization/summary` answers.
     *
     * This screen is seeded with a VERIFIED publisher holding nothing, so
     * until this existed a writer with money in the ledger was shown a
     * balance of $0 — the one number on the screen they came for, invented.
     * The gate below is held back for the same reason: whether this account
     * is a publisher is not known yet either.
     */
    loading: Boolean = false,
    onBack: () -> Unit = {},
    onWithdraw: () -> Unit = {},
    onMembers: () -> Unit = {},
    onVerify: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(EarningsTags.SCREEN),
    ) {
        AccountHeader("Earnings", onBack)

        if (loading) {
            EarningsSkeleton(
                Modifier.padding(horizontal = 16.dp).padding(top = 16.dp),
            )
            return@Column
        }

        if (!data.isVerifiedPublisher) {
            // The site's own gate: monetization is a verified publisher's
            // screen, and a reader who reaches it is shown the way in rather
            // than an empty dashboard.
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(BookweenPalette.card)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
                    .padding(20.dp)
                    .testTag(EarningsTags.NOT_A_PUBLISHER),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                BookweenLabel("Earnings are for verified publishers", 15, BookweenPalette.text, FontWeight.W700)
                BookweenLabel(
                    "Apply for verification to publish on Bookween and open memberships, " +
                        "rewards and withdrawals.",
                    13, BookweenPalette.textMuted, lineHeight = 20,
                )
                BookweenLabel(
                    "Apply for verification ›", 13, BookweenPalette.accent, FontWeight.W600,
                    modifier = Modifier.padding(top = 4.dp).clickable(onClick = onVerify),
                )
            }
            return@Column
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 32.dp),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(BookweenPalette.canvas)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
                    .padding(16.dp),
            ) {
                BookweenLabel("AVAILABLE BALANCE", 11, BookweenPalette.textMuted, FontWeight.W600)
                BookweenLabel(
                    Money.usd(data.availableUsdCents), 34, BookweenPalette.text, FontWeight.W700,
                    lineHeight = 36,
                    modifier = Modifier.padding(top = 4.dp).testTag(EarningsTags.AVAILABLE),
                )
                BookweenLabel(
                    "Minimum payout: ${Money.usd(data.minWithdrawalUsdCents)} available balance",
                    11, BookweenPalette.textMuted, FontWeight.W500,
                    modifier = Modifier.padding(top = 8.dp),
                )
                Box(
                    Modifier.padding(vertical = 12.dp).fillMaxWidth().height(1.dp)
                        .background(BookweenPalette.border),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(32.dp)) {
                    Amount("Pending", data.pendingUsdCents)
                    Amount("Paid out", data.paidOutUsdCents)
                }
            }

            BookweenLabel(
                "THIS MONTH", 12, BookweenPalette.textMuted, FontWeight.W700,
                modifier = Modifier.padding(top = 24.dp),
            )
            Row(
                modifier = Modifier.fillMaxWidth().padding(top = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                MonthCard(
                    "M", "Memberships", data.monthMembershipsUsdCents,
                    // Memberships has a screen behind it — who is paying —
                    // and Rewards does not, because a reward is an admin
                    // decision with nothing further for the writer to open.
                    onOpen = onMembers, modifier = Modifier.weight(1f),
                )
                MonthCard(
                    "★", "Bookween Rewards", data.monthRewardsUsdCents,
                    onOpen = null, modifier = Modifier.weight(1f),
                )
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(BookweenPalette.chrome)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(10.dp))
                    .padding(horizontal = 12.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                BookweenLabel("Adjustments", 12, BookweenPalette.textMuted, FontWeight.W500)
                Box(modifier = Modifier.weight(1f))
                BookweenLabel(
                    Money.usd(data.monthAdjustmentsUsdCents), 12, BookweenPalette.text, FontWeight.W700,
                )
            }

            BookweenLabel(
                "RECENT ACTIVITY", 12, BookweenPalette.textMuted, FontWeight.W700,
                modifier = Modifier.padding(top = 24.dp),
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp)),
            ) {
                if (data.ledger.isEmpty()) {
                    BookweenLabel(
                        "Nothing yet. Membership payments and rewards appear here as they happen.",
                        12, BookweenPalette.textMuted,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 24.dp)
                            .testTag(EarningsTags.LEDGER_EMPTY),
                    )
                }
                data.ledger.forEachIndexed { index, entry ->
                    if (index > 0) {
                        Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
                    }
                    LedgerRow(entry)
                }
            }

            BookweenLabel(
                "Balance is calculated from your earnings ledger, including payments, rewards, " +
                    "refunds and adjustments.",
                11, BookweenPalette.textMuted, lineHeight = 15,
                modifier = Modifier.padding(top = 16.dp),
            )

            val canWithdraw = data.availableUsdCents >= data.minWithdrawalUsdCents
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 20.dp)
                    .height(48.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(BookweenPalette.accent.copy(alpha = if (canWithdraw) 1f else 0.5f))
                    .clickable(enabled = canWithdraw, onClick = onWithdraw)
                    .testTag(EarningsTags.WITHDRAW),
                contentAlignment = Alignment.Center,
            ) {
                BookweenLabel("Withdraw funds", 14, BookweenPalette.accentContrast, FontWeight.W700)
            }
            if (!canWithdraw) {
                // Disabled with the reason rather than hidden: a writer who
                // cannot withdraw needs to know how much more it takes.
                BookweenLabel(
                    "Available ${Money.usd(data.availableUsdCents)} of the " +
                        "${Money.usd(data.minWithdrawalUsdCents)} minimum.",
                    11, BookweenPalette.textMuted, align = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                )
            }
        }
    }
}

@Composable
private fun Amount(label: String, cents: Int) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        BookweenLabel(label, 11, BookweenPalette.textMuted)
        BookweenLabel(
            Money.usd(cents), 14, BookweenPalette.text, FontWeight.W700,
            modifier = Modifier.padding(start = 6.dp),
        )
    }
}

@Composable
private fun MonthCard(
    glyph: String,
    label: String,
    cents: Int,
    onOpen: (() -> Unit)?,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(BookweenPalette.canvas)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
            .then(if (onOpen != null) Modifier.clickable(onClick = onOpen) else Modifier)
            .padding(12.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(BookweenPalette.chrome),
                contentAlignment = Alignment.Center,
            ) {
                BookweenLabel(glyph, 12, BookweenPalette.accentBright, FontWeight.W700)
            }
            BookweenLabel(
                label, 12, BookweenPalette.textMuted, FontWeight.W600, maxLines = 1,
            )
        }
        BookweenLabel(
            Money.usd(cents), 22, BookweenPalette.text, FontWeight.W700,
            modifier = Modifier.padding(top = 12.dp),
        )
        if (onOpen != null) {
            BookweenLabel(
                "See members →", 11, BookweenPalette.accentBright, FontWeight.W600,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }
}

@Composable
private fun LedgerRow(entry: LedgerEntryDto) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 12.dp)
            .testTag(EarningsTags.entry(entry.id)),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(modifier = Modifier.weight(1f)) {
            BookweenLabel(kindLabel(entry.kind), 13, BookweenPalette.text, FontWeight.W600)
            BookweenLabel(
                entry.description +
                    " · " + (SiteTime.parse(entry.createdAt)?.let { SiteTime.shortDate(it) }.orEmpty()) +
                    (if (entry.isPending) " · pending" else ""),
                11, BookweenPalette.textMuted, lineHeight = 16,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
        BookweenLabel(
            (if (entry.amountUsdCents >= 0) "+" else "−") + Money.usd(kotlin.math.abs(entry.amountUsdCents)),
            13,
            if (entry.amountUsdCents >= 0) BookweenPalette.accentBright else BookweenPalette.textMuted,
            FontWeight.W700,
        )
    }
}

/** The site's own five, in the site's own words. */
internal fun kindLabel(kind: String): String = when (kind) {
    "membership_payment" -> "Membership payment"
    "reward" -> "Bookween Reward"
    "refund" -> "Membership refund"
    "adjustment" -> "Adjustment"
    "withdrawal" -> "Withdrawal paid"
    // Never a raw column value on screen: an unknown kind is a row the server
    // added and this build has not been taught yet.
    else -> "Earnings entry"
}
