package com.bookween.app

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.text.BasicText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.feature.reader.ArticleText
import com.bookween.tokens.BookweenPalette

/**
 * The tabs, and which of them a screen belongs under.
 *
 * The site's own bottom bar (`components/navigation/mobile-bottom-nav.tsx`) is
 * Home, Search, Write, Messages and Following. Three of those five lead
 * somewhere that does not exist on Android yet, and a tab that opens nothing is
 * worse than an absent one — so this bar carries the tabs whose destinations
 * are built. Write, Messages and Following join it as their features land, in
 * the site's order.
 *
 * Browse is not on the site's bar. It is here because Android has no address
 * bar: on the web a reader reaches `/category/bhugol` by following a link or
 * typing it, and on a phone the taxonomy has to be somewhere reachable or the
 * category and topic screens can only ever be opened by a deep link from
 * outside the app.
 */
enum class Tab(val route: String, val label: String, val icon: ImageVector, val tag: String) {
    HOME(Destinations.FEED, "Home", Icons.Filled.Home, "tab:home"),
    SEARCH(Destinations.SEARCH, "Search", Icons.Filled.Search, "tab:search"),
    BROWSE(Destinations.BROWSE, "Browse", Icons.AutoMirrored.Filled.List, "tab:browse"),
}

/** The bar's own tag, so a test can assert it is absent as well as present. */
const val BOTTOM_BAR_TAG = "bottom-bar"

/**
 * Whether [route] is one of the tabs.
 *
 * An article and a hub are NOT: they are what a tab leads to, and Material
 * hides the bar on a detail screen so the content gets the whole display. The
 * site does the same thing by a different mechanism — its bar slides away as
 * you scroll into a piece.
 */
fun isTopLevel(route: String?): Boolean = Tab.entries.any { it.route == route }

@Composable
fun BookweenBottomBar(
    current: String?,
    onSelect: (Tab) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.testTag(BOTTOM_BAR_TAG)) {
        // The site's bar is separated from the page by a hairline rather than
        // by elevation, and that reads the same on a phone.
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border, modifier = Modifier.fillMaxWidth())
        NavigationBar(containerColor = BookweenPalette.chrome, tonalElevation = 0.dp) {
            for (tab in Tab.entries) {
                val selected = tab.route == current
                NavigationBarItem(
                    selected = selected,
                    onClick = { onSelect(tab) },
                    modifier = Modifier.testTag(tab.tag),
                    icon = { Icon(tab.icon, contentDescription = tab.label, modifier = Modifier.height(22.dp)) },
                    label = { TabLabel(tab.label) },
                    // Always shown, as on the site. Material allows hiding the
                    // unselected labels; with three tabs there is room, and a
                    // label a reader has to select to see is not a label.
                    alwaysShowLabel = true,
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = BookweenPalette.text,
                        selectedTextColor = BookweenPalette.text,
                        unselectedIconColor = BookweenPalette.textMuted,
                        unselectedTextColor = BookweenPalette.textMuted,
                        // Material's pill behind the selected icon. The site has
                        // no such thing — it marks the active tab with weight and
                        // colour alone — but the pill is how Android says
                        // "selected", and the rule is to keep the palette and
                        // adapt the convention. The fill is an existing token,
                        // not a new value.
                        indicatorColor = BookweenPalette.raised,
                    ),
                )
            }
        }
    }
}

@Composable
private fun TabLabel(text: String) {
    BasicText(
        text = ArticleText.build(listOf(Inline(text)), pairing = BookweenFonts.Interface),
        style = TextStyle(fontSize = 10.sp, lineHeight = 14.sp, color = androidx.compose.material3.LocalContentColor.current),
    )
}
