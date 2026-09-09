package com.bookween.app

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.navDeepLink
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.FeedSource
import com.bookween.feature.discover.HubRoute
import com.bookween.feature.discover.SearchRoute
import com.bookween.feature.discover.TaxonomyRoute
import com.bookween.feature.feed.FeedRoute
import com.bookween.feature.reader.ArticleRoute
import com.bookween.tokens.BookweenPalette

/**
 * Where the app can be, and the bookween.com URLs that reach each place.
 *
 * The routes mirror the site's own paths on purpose. A deep link is then the
 * same string with a host in front of it, so there is one shape to keep right
 * instead of two that must agree.
 */
object Destinations {
    const val FEED = "feed"
    const val SEARCH = "search"
    const val BROWSE = "browse"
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
    fun hub(kind: String, slug: String) = "hub/$kind/$slug"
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

    Scaffold(
        containerColor = BookweenPalette.canvas,
        // This Scaffold owns the bottom bar and NOTHING else. Every screen
        // inside draws its own top bar and takes its own top inset, so
        // WindowInsets(0) here keeps the top from being counted twice.
        contentWindowInsets = WindowInsets(0),
        bottomBar = {
            if (isTopLevel(route)) {
                BookweenBottomBar(current = route, onSelect = { tab -> navController.switchTo(tab) })
            }
        },
    ) { bar ->
        NavHost(
            navController = navController,
            startDestination = Destinations.FEED,
            // padding makes room for the bar; consumeWindowInsets tells the
            // screens inside that the navigation-bar inset is already paid for.
            // Without the second, a Scaffold inside adds it again and every
            // list ends a gesture-bar's height above the tabs.
            modifier = Modifier.padding(bar).consumeWindowInsets(bar),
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
                    onBack = { navController.popBackStack() },
                    onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                )
            }

            composable(Destinations.BROWSE) {
                TaxonomyRoute(
                    source = discovery,
                    onBack = { navController.popBackStack() },
                    onOpen = { kind, slug -> navController.navigate(Destinations.hub(kind, slug)) },
                )
            }

            composable(
                route = Destinations.ARTICLE,
                arguments = listOf(navArgument("slugOrId") { type = NavType.StringType }),
                // Both forms the site serves: the canonical /article/{slug} and the
                // short /p/{id} a share sheet produces.
                deepLinks = listOf(
                    navDeepLink { uriPattern = "$SITE/article/{slugOrId}" },
                    navDeepLink { uriPattern = "$SITE/p/{slugOrId}" },
                ),
            ) { entry ->
                ArticleRoute(
                    slugOrId = entry.arguments?.getString("slugOrId").orEmpty(),
                    source = articles,
                    // popBackStack returns false when this is the ONLY entry —
                    // which is exactly what a deep link from outside produces. The
                    // reader then lands on the feed rather than on nothing.
                    onBack = {
                        if (!navController.popBackStack()) {
                            navController.navigate(Destinations.FEED) { popUpTo(0) }
                        }
                    },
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
                        onBack = {
                            if (!navController.popBackStack()) {
                                navController.navigate(Destinations.FEED) { popUpTo(0) }
                            }
                        },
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
