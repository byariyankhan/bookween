package com.bookween.app

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import androidx.navigation.navDeepLink
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.FeedSource
import com.bookween.feature.discover.HubRoute
import com.bookween.feature.discover.SearchRoute
import com.bookween.feature.feed.FeedRoute
import com.bookween.feature.reader.ArticleRoute
import com.bookween.feature.reader.ArticleText
import com.bookween.tokens.BookweenPalette

/**
 * Where the app can be, and the bookween.com URLs that reach each place.
 *
 * Every destination here exists on the site, at the same path. That is not a
 * coincidence to be maintained by hand — the mobile web's information
 * architecture is the source of truth, so a route with no page behind it on
 * bookween.com is a route that does not belong here, and a page the site has
 * is one this app owes its readers.
 *
 * Routes mirror the site's own paths for a second reason too: a deep link is
 * then the same string with a host in front of it, so there is one shape to
 * keep right instead of two that must agree.
 */
object Destinations {
    const val FEED = "feed"
    const val SEARCH = "search"
    const val WRITE = "write"
    const val MESSAGES = "messages"
    const val FOLLOWING = "following"
    const val NOTIFICATIONS = "notifications"
    const val PROFILE = "me"
    const val ARTICLE = "article/{slugOrId}"

    /**
     * A category and a topic are SEPARATE destinations, and that is forced
     * rather than chosen.
     *
     * One route `hub/{kind}/{slug}` with deep links for `/category/{slug}` and
     * `/topic/{slug}` cannot work: neither URL can fill `{kind}`, so the
     * argument arrives missing. Inferring it from `destination.route` does not
     * rescue it either — that is the PATTERN, `hub/{kind}/{slug}`, not the URL
     * that arrived, so every topic link would open as a category.
     *
     * With the kind literal in the route there is nothing to infer.
     */
    const val CATEGORY = "hub/category/{slug}"
    const val TOPIC = "hub/topic/{slug}"

    fun article(slugOrId: String) = "article/$slugOrId"
}

private const val SITE = "https://bookween.com"

@Composable
fun BookweenApp(
    feed: FeedSource,
    articles: ArticleSource,
    discovery: DiscoverySource,
    navController: NavHostController = rememberNavController(),
) {
    val current by navController.currentBackStackEntryAsState()
    val route = current?.destination?.route
    val chrome = isTopLevel(route)

    Scaffold(
        containerColor = BookweenPalette.canvas,
        // This Scaffold owns the chrome and nothing else. The bars take their
        // own status- and navigation-bar insets, the way the site's fixed
        // header and bar do, so WindowInsets(0) here keeps them from being
        // counted twice.
        contentWindowInsets = WindowInsets(0),
        topBar = {
            if (chrome) {
                BookweenTopBar(
                    onLogo = { navController.switchTo(Tab.HOME) },
                    onNotifications = { navController.navigate(Destinations.NOTIFICATIONS) },
                    onProfile = { navController.navigate(Destinations.PROFILE) },
                )
            }
        },
        bottomBar = {
            if (chrome) {
                BookweenBottomBar(current = route, onSelect = { navController.switchTo(it) })
            }
        },
    ) { bars ->
        NavHost(
            navController = navController,
            startDestination = Destinations.FEED,
            // padding makes room for the bars; consumeWindowInsets tells the
            // screens inside that the system insets are already paid for.
            // Without the second, a Scaffold inside adds them again and every
            // list ends a gesture bar's height above the tabs.
            modifier = Modifier.padding(bars).consumeWindowInsets(bars),
        ) {
            composable(Destinations.FEED) {
                FeedRoute(
                    source = feed,
                    onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                )
            }

            composable(Destinations.SEARCH) {
                SearchRoute(
                    source = discovery,
                    onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                )
            }

            // The five tabs' remaining screens, the bell and the profile.
            // They are destinations because the site has them, and they are
            // stubs because this build does not have them yet — which is a
            // statement about the build, not about the product. Each is
            // replaced by its real screen as it lands.
            for ((route, title) in listOf(
                Destinations.WRITE to "Write",
                Destinations.MESSAGES to "Messages",
                Destinations.FOLLOWING to "Following",
                Destinations.NOTIFICATIONS to "Notifications",
                Destinations.PROFILE to "Your profile",
            )) {
                composable(route) { NotInThisBuild(title) }
            }

            composable(
                route = Destinations.ARTICLE,
                arguments = listOf(navArgument("slugOrId") { type = NavType.StringType }),
                // Both forms the site serves: the canonical /article/{slug} and
                // the short /p/{id} a share sheet produces.
                deepLinks = listOf(
                    navDeepLink { uriPattern = "$SITE/article/{slugOrId}" },
                    navDeepLink { uriPattern = "$SITE/p/{slugOrId}" },
                ),
            ) { entry ->
                ArticleRoute(
                    slugOrId = entry.arguments?.getString("slugOrId").orEmpty(),
                    source = articles,
                    onBack = { navController.backOrHome() },
                )
            }

            for ((route, kind, sitePath) in listOf(
                Triple(Destinations.CATEGORY, "category", "category"),
                Triple(Destinations.TOPIC, "topic", "topic"),
            )) {
                composable(
                    route = route,
                    arguments = listOf(navArgument("slug") { type = NavType.StringType }),
                    deepLinks = listOf(navDeepLink { uriPattern = "$SITE/$sitePath/{slug}" }),
                ) { entry ->
                    HubRoute(
                        kind = kind,
                        slug = entry.arguments?.getString("slug").orEmpty(),
                        source = discovery,
                        onBack = { navController.backOrHome() },
                        onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                    )
                }
            }
        }
    }
}

/**
 * Switches to a tab the way Android expects a tab to behave.
 *
 * `popUpTo(start)` is the one carrying weight: without it every tab visited
 * stays on the stack and the back gesture walks a reader back through their
 * whole tour instead of leaving the app. `saveState`/`restoreState` return
 * them to where they were in a tab rather than to its top.
 *
 * `launchSingleTop` is belt and braces, and measured as such: with these
 * flags the back stack is identical whether it is here or not, because the
 * pop happens before the push and re-selecting the start destination
 * collapses anyway. It stays because it is the documented shape of this
 * pattern and it starts mattering the moment one of the other flags changes
 * — but nothing here depends on it, and no comment should say it does.
 */
private fun NavHostController.switchTo(tab: Tab) {
    navigate(tab.route) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}

/**
 * `popBackStack` returns false when this is the ONLY entry — which is exactly
 * what a deep link from outside produces. The reader then lands on the feed
 * rather than on nothing.
 */
private fun NavHostController.backOrHome() {
    if (!popBackStack()) navigate(Destinations.FEED) { popUpTo(0) }
}

/**
 * A destination the site has and this build does not.
 *
 * Said plainly rather than dressed up as a feature: the tab is not removed,
 * because the product has it, and it does not pretend to work, because the
 * app does not.
 */
@Composable
private fun NotInThisBuild(title: String) {
    Column(
        modifier = Modifier.fillMaxSize().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        BasicText(
            text = ArticleText.build(listOf(Inline(title)), pairing = BookweenFonts.Interface),
            style = TextStyle(fontSize = 20.sp, color = BookweenPalette.text, textAlign = TextAlign.Center),
        )
        BasicText(
            text = ArticleText.build(
                listOf(Inline("This part of Bookween is not in this build of the app yet.")),
                pairing = BookweenFonts.Interface,
            ),
            style = TextStyle(
                fontSize = 15.sp,
                lineHeight = 22.sp,
                color = BookweenPalette.textMuted,
                textAlign = TextAlign.Center,
            ),
            modifier = Modifier.padding(top = 8.dp),
        )
    }
}
