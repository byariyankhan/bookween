package com.bookween.app

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenFonts
import com.bookween.core.design.BookweenIcons
import com.bookween.core.model.Inline
import com.bookween.feature.reader.ArticleText
import com.bookween.tokens.BookweenPalette

/**
 * The five tabs, in the site's order.
 *
 * This list IS `components/navigation/mobile-bottom-nav.tsx`. Not a subset
 * chosen for what happens to be built, not with anything added: the mobile
 * web's information architecture is the source of truth, and a tab that is
 * absent, renamed, reordered or invented is a different product, not an
 * adaptation of this one.
 *
 * (An earlier version of this file dropped Write, Messages and Following and
 * added a "Browse" of its own. There is no /browse on the site. Corrected.)
 */
enum class Tab(
    val route: String,
    val label: String,
    val icon: Int,
    val tag: String,
    /** Write is drawn differently, on the site and here: accent, in a box. */
    val isWrite: Boolean = false,
) {
    HOME(Destinations.FEED, "Home", BookweenIcons.home, "tab:home"),
    SEARCH(Destinations.SEARCH, "Search", BookweenIcons.search, "tab:search"),
    WRITE(Destinations.WRITE, "Write", BookweenIcons.pencil, "tab:write", isWrite = true),
    MESSAGES(Destinations.MESSAGES, "Messages", BookweenIcons.envelope, "tab:messages"),
    FOLLOWING(Destinations.FOLLOWING, "Following", BookweenIcons.users, "tab:following"),
}

const val BOTTOM_BAR_TAG = "bottom-bar"
const val TOP_BAR_TAG = "top-bar"
const val BELL_TAG = "chrome:notifications"
const val AVATAR_TAG = "chrome:profile"

/** The screens the chrome belongs to: the five tabs, and nothing else. */
fun isTopLevel(route: String?): Boolean = Tab.entries.any { it.route == route }

/**
 * The header: the mark, the bell, the reader.
 *
 * 56dp on chrome with a hairline under it, which is the site's `h-14
 * border-b border-border bg-chrome`. The status-bar inset is taken here
 * rather than by the screen below, so the bar's fill runs behind it the way
 * a fixed header does on the web.
 */
@Composable
fun BookweenTopBar(
    modifier: Modifier = Modifier,
    avatarUrl: String? = null,
    onLogo: () -> Unit = {},
    onNotifications: () -> Unit = {},
    onProfile: () -> Unit = {},
) {
    Column(modifier = modifier.background(BookweenPalette.chrome).testTag(TOP_BAR_TAG)) {
        Row(
            modifier = Modifier
                .statusBarsPadding()
                .fillMaxWidth()
                .height(56.dp)
                .padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                modifier = Modifier.clickable(onClick = onLogo),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Image(
                    painter = painterResource(BookweenIcons.logo),
                    contentDescription = "Bookween home",
                    colorFilter = ColorFilter.tint(BookweenPalette.text),
                    modifier = Modifier.size(32.dp),
                )
                // "Bookween" at 21px with a 23px B, exactly as the site's
                // mobile brand link sets it.
                Wordmark()
            }
            Box(modifier = Modifier.weight(1f))
            ChromeButton(BookweenIcons.bell, "Notifications", BELL_TAG, onNotifications)
            Avatar(avatarUrl, onProfile)
        }
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
    }
}

/**
 * The bar: five tabs on chrome, above a strip for the gesture bar.
 *
 * Material's NavigationBar is not used, and that is the rule rather than a
 * preference: its selected-tab pill, its own heights and its label behaviour
 * are Material's visual language, and the site marks an active tab with
 * weight and colour alone. What IS taken from the platform is mechanical —
 * a 48dp+ target per tab, the navigation-bar inset, the ripple on touch.
 */
@Composable
fun BookweenBottomBar(
    current: String?,
    onSelect: (Tab) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.background(BookweenPalette.chrome).testTag(BOTTOM_BAR_TAG)) {
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
        Row(
            modifier = Modifier.fillMaxWidth().height(64.dp).padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            for (tab in Tab.entries) {
                TabItem(
                    tab = tab,
                    selected = tab.route == current,
                    onClick = { onSelect(tab) },
                    modifier = Modifier.weight(1f),
                )
            }
        }
        // The site reserves `h-5` under the row for the phone's home
        // indicator. Android knows the real size, so it is asked.
        Box(modifier = Modifier.fillMaxWidth().navigationBarsPadding())
    }
}

@Composable
private fun TabItem(tab: Tab, selected: Boolean, onClick: () -> Unit, modifier: Modifier) {
    val colour = when {
        tab.isWrite -> BookweenPalette.accent
        selected -> BookweenPalette.text
        else -> BookweenPalette.textMuted
    }
    Column(
        modifier = modifier
            .fillMaxWidth()
            .height(64.dp)
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
            .testTag(tab.tag),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        if (tab.isWrite) {
            // The outlined square the site draws around the pencil.
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .border(1.dp, BookweenPalette.accent, RoundedCornerShape(4.dp)),
                contentAlignment = Alignment.Center,
            ) { Glyph(tab.icon, tab.label, colour, 16.dp) }
        } else {
            Glyph(tab.icon, tab.label, colour, 21.dp)
        }
        Label(
            tab.label,
            colour,
            // The site's active tab is semibold; Write always is.
            if (selected || tab.isWrite) FontWeight.W600 else FontWeight.W400,
        )
    }
}

@Composable
private fun Glyph(icon: Int, description: String, colour: Color, size: androidx.compose.ui.unit.Dp) {
    Image(
        painter = painterResource(icon),
        contentDescription = description,
        colorFilter = ColorFilter.tint(colour),
        modifier = Modifier.size(size),
    )
}

@Composable
private fun Label(text: String, colour: Color, weight: FontWeight) {
    BasicText(
        text = ArticleText.build(listOf(Inline(text)), pairing = BookweenFonts.Interface, baseWeight = weight),
        style = TextStyle(fontSize = 10.sp, lineHeight = 14.sp, fontWeight = weight, color = colour),
        modifier = Modifier.padding(top = 4.dp),
    )
}

@Composable
private fun Wordmark() {
    Row(verticalAlignment = Alignment.Bottom) {
        BasicText(
            text = ArticleText.build(listOf(Inline("B")), pairing = BookweenFonts.Interface, baseWeight = FontWeight.W700),
            style = TextStyle(fontSize = 23.sp, fontWeight = FontWeight.W700, color = BookweenPalette.text),
        )
        BasicText(
            text = ArticleText.build(listOf(Inline("ookween")), pairing = BookweenFonts.Interface, baseWeight = FontWeight.W700),
            style = TextStyle(fontSize = 21.sp, fontWeight = FontWeight.W700, color = BookweenPalette.text),
        )
    }
}

@Composable
private fun ChromeButton(icon: Int, description: String, tag: String, onClick: () -> Unit) {
    Box(
        // 40dp of glyph in a 48dp target: the site's own control is 40, and
        // 48 is what a finger needs. The platform mechanic wins here; the
        // drawing does not change.
        modifier = Modifier
            .size(48.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick)
            .testTag(tag),
        contentAlignment = Alignment.Center,
    ) { Glyph(icon, description, BookweenPalette.text, 24.dp) }
}

@Composable
private fun Avatar(url: String?, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(48.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick)
            .testTag(AVATAR_TAG),
        contentAlignment = Alignment.Center,
    ) {
        if (url != null) {
            AsyncImage(
                model = url,
                contentDescription = "Your profile",
                modifier = Modifier.size(32.dp).clip(CircleShape),
            )
        } else {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(BookweenPalette.surface),
                contentAlignment = Alignment.Center,
            ) { Glyph(BookweenIcons.person, "Your profile", BookweenPalette.textMuted, 20.dp) }
        }
    }
}
