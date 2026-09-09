package com.bookween.feature.people

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.design.ToggleRow
import com.bookween.tokens.BookweenPalette

object MembershipSheetTags {
    const val SHEET = "membership:sheet"
    const val PRICE = "membership:price"
    const val TOGGLE = "membership:toggle"
    const val SAVE = "membership:save"
    const val ERROR = "membership:error"
}

/** The site's own floor: below this the endpoint refuses the number. */
internal const val MEMBERSHIP_MIN_USD_CENTS = 100

/**
 * The writer's own membership control — `membership-settings-sheet.tsx`.
 *
 * A monthly price, a Membership toggle, Cancel and Save. Prices are in US
 * dollars, the platform's canonical currency, and deliberately carry no taka
 * equivalent (the founder's call: the site reads international from day one;
 * a BDT conversion belongs to the future bKash checkout step).
 *
 * The toggle is positive — "Membership", on when membership is on. The Figma
 * frame labelled it "No Membership", and a negative toggle inverts what the
 * switch position means: a writer with membership ON saw a control that
 * looked switched off.
 *
 * Typing a price is also how a writer turns membership on, because the field
 * used to be disabled whenever the toggle was off — which it is by default,
 * for everyone who has never set one — so the first thing a writer saw was a
 * greyed-out box that read as "custom pricing is not available".
 */
@Composable
fun MembershipPriceSheet(
    priceUsdCents: Int?,
    busy: Boolean,
    error: String?,
    onDismiss: () -> Unit,
    onSave: (Int?) -> Unit,
) {
    var price by remember(priceUsdCents) {
        mutableStateOf(priceUsdCents?.let { dollars(it).removePrefix("$") } ?: "")
    }
    var on by remember(priceUsdCents) { mutableStateOf(priceUsdCents != null) }
    var refusal by remember { mutableStateOf<String?>(null) }

    BookweenBottomSheet(
        onDismiss = onDismiss,
        scrimLabel = "Close",
        tag = MembershipSheetTags.SHEET,
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            BookweenLabel("Membership Settings", 18, BookweenPalette.text, FontWeight.W700)

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                BookweenLabel(
                    "MONTHLY PRICE", 13, BookweenPalette.textMuted, FontWeight.W600,
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(BookweenPalette.chrome)
                        .border(1.dp, BookweenPalette.border, RoundedCornerShape(8.dp))
                        .padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    BookweenLabel("$", 16, BookweenPalette.accent, FontWeight.W600)
                    androidx.compose.foundation.layout.Box(modifier = Modifier.weight(1f)) {
                        if (price.isEmpty()) {
                            BookweenLabel("0.99", 16, BookweenPalette.textMuted)
                        }
                        BasicTextField(
                            value = price,
                            onValueChange = { raw ->
                                // Digits and one dot, seven characters — the
                                // site's own filter, applied as you type
                                // rather than refused on save.
                                price = raw.filter { it.isDigit() || it == '.' }.take(7)
                                if (price.isNotEmpty()) on = true
                                refusal = null
                            },
                            singleLine = true,
                            textStyle = TextStyle(fontSize = 16.sp, color = BookweenPalette.text),
                            cursorBrush = SolidColor(BookweenPalette.accent),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            modifier = Modifier.fillMaxWidth().testTag(MembershipSheetTags.PRICE),
                        )
                    }
                    BookweenLabel("/mo", 16, BookweenPalette.textMuted)
                }
                BookweenLabel(
                    "You choose the price. Minimum $1/month. This is also what unlocks " +
                        "publishing member-only articles.",
                    12, BookweenPalette.textMuted, lineHeight = 17,
                )
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .background(BookweenPalette.chrome)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(8.dp))
                    .padding(horizontal = 12.dp),
            ) {
                ToggleRow(
                    label = "Membership",
                    body = if (on) {
                        "Readers can join at this price, and you can publish member-only articles"
                    } else {
                        "Readers won't see a membership option on your profile"
                    },
                    on = on,
                    tag = MembershipSheetTags.TOGGLE,
                    onToggle = {
                        // Switching membership off clears the price rather
                        // than leaving a number in a field that no longer
                        // applies — the two controls would otherwise disagree
                        // on screen about what Save is going to do.
                        if (on) price = ""
                        on = !on
                        refusal = null
                    },
                )
            }

            (refusal ?: error)?.let {
                BookweenLabel(
                    it, 12, BookweenPalette.error,
                    modifier = Modifier.fillMaxWidth().testTag(MembershipSheetTags.ERROR),
                )
            }

            PrimaryButton(
                label = "Save",
                busy = busy,
                busyLabel = "Saving…",
                onClick = {
                    val cents = parseUsdToCents(price)
                    if (on && (cents == null || cents < MEMBERSHIP_MIN_USD_CENTS)) {
                        refusal = "Set a monthly price of at least $1, or switch membership off."
                        return@PrimaryButton
                    }
                    onSave(if (on) cents else null)
                },
                tag = MembershipSheetTags.SAVE,
            )
        }
    }
}

/**
 * "4.99" to 499 — `lib/currency.ts`'s own `parseUsdToCents`.
 *
 * Rounds rather than truncates, so "0.999" is a cent's worth of typing and
 * not a silent loss, and answers null for anything that is not a number.
 */
internal fun parseUsdToCents(raw: String): Int? {
    val trimmed = raw.trim().removePrefix("$")
    if (trimmed.isEmpty()) return null
    val value = trimmed.toDoubleOrNull() ?: return null
    if (value < 0) return null
    return Math.round(value * 100).toInt()
}
