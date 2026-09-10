package com.bookween.app

import android.os.SystemClock
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.AnimatedBookLogo
import com.bookween.core.design.BookweenFonts
import com.bookween.core.design.BookweenIcons
import com.bookween.core.model.Inline
import com.bookween.core.design.ArticleText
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

/**
 * Whether the bottom bar is showing, and the scrolling that decides it.
 *
 * `mobile-bottom-nav.tsx` hides the bar when the reader scrolls down and
 * brings it back when they scroll up, and the app did not — the founder's
 * report of 2026-09-10. On a phone the bar costs 64dp of a screen whose whole
 * job is a column of text, and a reader going down an article wants the text.
 *
 * The rules are the site's own, number for number, because a bar that hid on a
 * different trigger would feel like a different product:
 *
 * - 28 units of movement in ONE direction before it moves at all, so a thumb
 *   resting on a list does not flap it.
 * - a direction change resets that count, so the bar answers the gesture the
 *   reader is making now rather than the sum of the last few.
 * - 350ms between toggles, which is what stops a fast flick that wobbles from
 *   toggling twice.
 * - at the top of a list it is always shown.
 *
 * The clock is a parameter so a test can pin it. Nothing here reads the wall
 * clock on its own.
 */
@Stable
class ChromeVisibility(
    private val thresholdPx: Float,
    private val clock: () -> Long = { SystemClock.uptimeMillis() },
) {
    var hidden by mutableStateOf(false)
        private set

    private var lastDirection = 0
    private var accumulated = 0f
    /**
     * Null until the bar has moved once.
     *
     * Not `0L`: a cooldown measured from zero is a cooldown against a toggle
     * that never happened, and on a clock counting from process start — which
     * is what `SystemClock.uptimeMillis()` is under a test — it swallows the
     * FIRST hide of the session. The site's `lastToggleAt = 0` is safe only
     * because `performance.now()` is milliseconds since the page loaded.
     */
    private var lastToggleAt: Long? = null

    /** Shown again, and the count forgotten — a new screen starts at the top. */
    fun show() {
        hidden = false
        accumulated = 0f
        lastDirection = 0
    }

    /**
     * One scroll step, in Compose's sign convention: a POSITIVE delta is the
     * content moving down, which is the reader scrolling up.
     */
    fun onScroll(delta: Float) {
        // The site's `scrollDelta`: positive when scrolling DOWN the page.
        val scrolled = -delta
        val direction = when {
            scrolled > 0f -> 1
            scrolled < 0f -> -1
            else -> return
        }
        if (direction != lastDirection) accumulated = 0f
        lastDirection = direction
        accumulated += kotlin.math.abs(scrolled)
        if (accumulated < thresholdPx) return
        val now = clock()
        val last = lastToggleAt
        if (last != null && now - last < TOGGLE_COOLDOWN_MS) return
        hidden = direction > 0
        lastToggleAt = now
        accumulated = 0f
    }

    /**
     * Every scroll inside the tab, whichever list or column it came from.
     *
     * A nested-scroll connection rather than one screen's `LazyListState`: the
     * bar belongs to the chrome, and five tabs each handing it their own
     * scroll state would be five places to forget.
     */
    val nestedScroll: NestedScrollConnection = object : NestedScrollConnection {
        override fun onPostScroll(
            consumed: Offset,
            available: Offset,
            source: NestedScrollSource,
        ): Offset {
            // Nothing left to consume upward means the list is at its top,
            // which is the site's `scrollY <= 8`.
            if (available.y > 0f) show() else onScroll(consumed.y)
            return Offset.Zero
        }
    }

    private companion object {
        const val TOGGLE_COOLDOWN_MS = 350L
    }
}

/** The site's 28 CSS pixels, in this display's own units. */
@Composable
fun rememberChromeVisibility(): ChromeVisibility {
    val threshold = with(LocalDensity.current) { 28.dp.toPx() }
    return remember(threshold) { ChromeVisibility(threshold) }
}

/** The site's own bar height — `h-16` of tabs, above the gesture strip. */
val BOTTOM_BAR_HEIGHT = 64.dp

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
                // The mark draws itself here, as it does in the site's navbar.
                AnimatedBookLogo(modifier = Modifier.size(32.dp))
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
    hidden: Boolean = false,
) {
    // Translated out of the way rather than removed: the site's bar is
    // `fixed`, so the page under it never reflows as it goes. A bar that left
    // the layout would move the last card of the feed on every scroll.
    val progress by animateFloatAsState(
        targetValue = if (hidden) 1f else 0f,
        // `duration-400 ease-out`, and ease-out is cubic-bezier(0, 0, .58, 1)
        // — not Compose's LinearOutSlowIn, which is a different curve.
        animationSpec = tween(durationMillis = 400, easing = CubicBezierEasing(0f, 0f, 0.58f, 1f)),
        label = "bottom-bar",
    )
    Column(
        modifier = modifier
            .graphicsLayer { translationY = progress * size.height }
            .background(BookweenPalette.chrome)
            .testTag(BOTTOM_BAR_TAG),
    ) {
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
        Row(
            modifier = Modifier.fillMaxWidth().height(BOTTOM_BAR_HEIGHT).padding(horizontal = 12.dp),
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

/**
 * How long the opening screen holds, at minimum.
 *
 * One pass of the mark — 73 frames at 30fps — and not a millisecond of
 * invented delay beyond it. The app is doing real work behind this screen
 * (restoring the session, asking who the reader is); this only stops that
 * work from finishing so fast that the animation is never seen.
 */
const val OPENING_MILLIS = 2_433L

/**
 * How long the app will wait for the session before opening anyway.
 *
 * `restore()` can reach the network, and a request that hangs must not be
 * able to hold a reader on a splash screen. Past this the app opens on what
 * it knows and corrects itself when the answer lands — which is exactly what
 * it did before there was an opening screen at all.
 */
const val OPENING_CAP_MILLIS = 5_000L

const val OPENING_TAG = "opening"

/**
 * What the app opens on: the mark, drawing itself, on the brand green.
 *
 * The site has no equivalent — a web page has no launch — so this is the one
 * screen in the app with no counterpart to copy, and it is built out of the
 * pieces that do have one: the same animation the navbar plays, the same
 * green the launcher icon sits on, the same wordmark the auth screens set.
 */
@Composable
fun OpeningScreen(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.accent)
            .testTag(OPENING_TAG),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        AnimatedBookLogo(
            colour = BookweenPalette.accentContrast,
            // No rest between passes here: the screen is gone before a second
            // pass could start, and a logo that pauses on a splash reads as a
            // stall.
            restMillis = 0,
            modifier = Modifier.size(120.dp),
        )
        Row(
            modifier = Modifier.padding(top = 8.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            BasicText(
                text = ArticleText.build(
                    listOf(Inline("Bookween")),
                    pairing = BookweenFonts.Interface,
                    baseWeight = FontWeight.W700,
                ),
                style = TextStyle(
                    fontSize = 24.sp,
                    fontWeight = FontWeight.W700,
                    color = BookweenPalette.accentContrast,
                ),
            )
        }
    }
}
