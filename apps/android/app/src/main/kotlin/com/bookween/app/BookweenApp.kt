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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.lifecycle.compose.collectAsStateWithLifecycle as collectAsState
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
import com.bookween.core.model.OnboardingGate
import com.bookween.core.network.ProfileResult
import kotlinx.coroutines.launch
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.FeedSource
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.ProfileSource
import com.bookween.core.model.OnboardingStep
import com.bookween.core.session.BookweenSession
import com.bookween.core.session.SessionState
import com.bookween.feature.auth.LogInRoute
import com.bookween.feature.auth.PasswordResetRoute
import com.bookween.feature.auth.SignUpRoute
import com.bookween.feature.auth.SuspendedScreen
import com.bookween.feature.auth.VerifyEmailRoute
import com.bookween.feature.auth.VerifyOrigin
import com.bookween.feature.onboarding.InterestsRoute
import com.bookween.feature.onboarding.LanguageRoute
import com.bookween.feature.onboarding.LocationRoute
import com.bookween.feature.people.FollowingRoute
import com.bookween.feature.people.ProfileRoute
import com.bookween.feature.discover.HubRoute
import com.bookween.feature.discover.SearchRoute
import com.bookween.feature.feed.FeedRoute
import com.bookween.feature.reader.ArticleRoute
import com.bookween.core.design.ArticleText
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

    /** The auth screens, at the site's own paths. */
    const val SIGN_UP = "signup"
    const val LOG_IN = "login"
    const val VERIFY_EMAIL = "verify-email"
    const val FORGOT_PASSWORD = "forgot-password"

    /**
     * Where a suspended reader lands, carrying the reason staff recorded.
     *
     * The reason travels in the route because it cannot be fetched: suspending
     * deletes every session, so by the time this screen is shown there is no
     * credential left to ask with. The sign-in refusal is the only moment it
     * exists.
     */
    const val SUSPENDED = "suspended?reason={reason}"

    fun suspended(reason: String?): String =
        "suspended?reason=" + java.net.URLEncoder.encode(reason.orEmpty(), "UTF-8")

    /** The three onboarding steps, in the order the gate asks them. */
    const val ONBOARDING_INTERESTS = "onboarding/interests"
    const val ONBOARDING_LANGUAGE = "onboarding/language"
    const val ONBOARDING_LOCATION = "onboarding/location"

    /** One writer or reader, by the code every profileHref carries. */
    const val PROFILE_OF = "id/{code}"

    fun profileOf(code: String): String = "id/" + java.net.URLEncoder.encode(code, "UTF-8")

    fun onboarding(step: OnboardingStep): String = when (step) {
        OnboardingStep.INTERESTS -> ONBOARDING_INTERESTS
        OnboardingStep.LANGUAGE -> ONBOARDING_LANGUAGE
        OnboardingStep.LOCATION -> ONBOARDING_LOCATION
    }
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
    people: PeopleSource,
    session: BookweenSession,
    profiles: ProfileSource,
    navController: NavHostController = rememberNavController(),
) {
    val current by navController.currentBackStackEntryAsState()
    val route = current?.destination?.route
    val state by session.state.collectAsState()
    val chrome = isTopLevel(route)

    // The chrome is for a reader who is reading. An auth or onboarding screen
    // owns the whole display, the way it does on the site.
    val signedIn = state as? SessionState.SignedIn
    val scope = rememberCoroutineScope()

    // One check at launch: is the stored session still real, and if so has
    // this reader finished answering. Offline keeps them signed in — being on
    // a train is not one of the things that ends a session.
    //
    // The ANSWER and the ACT are two effects, and that is not tidiness. The
    // check has to start immediately, but the NavHost below has not set its
    // graph on the controller yet at that moment, and navigating before it
    // does throws "Navigation graph has not been set" — on launch, for every
    // signed-in reader. So the answer is parked in state and acted on only
    // once `route` is non-null, which is the graph saying it is ready.
    var launchTarget by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        session.restore()
        val user = (session.state.value as? SessionState.SignedIn)?.user ?: return@LaunchedEffect
        // Verification before onboarding, in the site's order. An unverified
        // account is answered 403 by every profile write, so the interests
        // picker would be a screen whose only button cannot work.
        if (!user.emailVerified) {
            launchTarget = Destinations.VERIFY_EMAIL
            return@LaunchedEffect
        }
        val profile = (profiles.profile() as? ProfileResult.Found)?.profile
        OnboardingGate.firstMissingStep(profile)?.let { launchTarget = Destinations.onboarding(it) }
    }

    // The only writer of user.lastSeenAt. Foreground-only and signed-in-only:
    // it stops when this composition leaves, so a backgrounded app does not
    // keep claiming its reader is online. Without it every Android reader is
    // permanently offline in every other reader's strip — a wrong answer
    // nobody would think to look for.
    LaunchedEffect(signedIn != null) {
        if (signedIn == null) return@LaunchedEffect
        while (true) {
            people.heartbeat()
            kotlinx.coroutines.delay(PRESENCE_INTERVAL_MILLIS)
        }
    }

    LaunchedEffect(launchTarget, route != null) {
        val target = launchTarget ?: return@LaunchedEffect
        if (route == null) return@LaunchedEffect
        launchTarget = null
        navController.navigate(target) { popUpTo(0) }
    }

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

            composable(Destinations.SIGN_UP) {
                SignUpRoute(
                    session = session,
                    onLogIn = { navController.navigate(Destinations.LOG_IN) { popUpTo(Destinations.SIGN_UP) { inclusive = true } } },
                    // Verified, from the in-place stage. The site pushes "/"
                    // and the gate then sends a fresh account to its first
                    // onboarding step; that is done here explicitly, because
                    // there is no gate between an app and its own screens.
                    onSignedIn = { scope.launch { navController.afterSignIn(profiles) } },
                )
            }

            composable(Destinations.LOG_IN) {
                LogInRoute(
                    session = session,
                    onSignUp = { navController.navigate(Destinations.SIGN_UP) { popUpTo(Destinations.LOG_IN) { inclusive = true } } },
                    onForgotPassword = { navController.navigate(Destinations.FORGOT_PASSWORD) },
                    onSuspended = { reason ->
                        navController.navigate(Destinations.suspended(reason)) { popUpTo(0) }
                    },
                    onSignedIn = { scope.launch { navController.afterSignIn(profiles) } },
                )
            }

            composable(Destinations.VERIFY_EMAIL) {
                VerifyEmailRoute(
                    session = session,
                    email = signedIn?.user?.email.orEmpty(),
                    // Nothing was sent to open this screen, so the resend is
                    // live immediately — the standalone page's own behaviour.
                    origin = VerifyOrigin.STANDALONE,
                    onVerified = { scope.launch { navController.afterSignIn(profiles) } },
                    onEscape = {
                        scope.launch { session.signOut() }
                        navController.navigate(Destinations.LOG_IN) { popUpTo(0) }
                    },
                )
            }

            composable(
                route = Destinations.SUSPENDED,
                arguments = listOf(
                    navArgument("reason") { type = NavType.StringType; defaultValue = "" },
                ),
            ) { entry ->
                SuspendedScreen(
                    reason = entry.arguments?.getString("reason")?.takeIf { it.isNotBlank() },
                    onHelp = { /* /help is a web page; opening it is Phase 2 work. */ },
                    onSignOut = {
                        scope.launch { session.signOut() }
                        navController.navigate(Destinations.LOG_IN) { popUpTo(0) }
                    },
                )
            }

            composable(Destinations.FORGOT_PASSWORD) {
                PasswordResetRoute(
                    session = session,
                    onDone = { navController.navigate(Destinations.LOG_IN) { popUpTo(0) } },
                    onBackToLogIn = { navController.navigate(Destinations.LOG_IN) { popUpTo(0) } },
                )
            }

            composable(Destinations.ONBOARDING_INTERESTS) {
                InterestsRoute(
                    profiles = profiles,
                    onNext = { navController.navigate(Destinations.ONBOARDING_LANGUAGE) },
                    onSignedOut = { navController.toSignIn(session) },
                )
            }

            composable(Destinations.ONBOARDING_LANGUAGE) {
                LanguageRoute(
                    profiles = profiles,
                    onNext = { navController.navigate(Destinations.ONBOARDING_LOCATION) },
                    onBack = { navController.popBackStack() },
                    onSignedOut = { navController.toSignIn(session) },
                )
            }

            composable(Destinations.ONBOARDING_LOCATION) {
                LocationRoute(
                    profiles = profiles,
                    // Onboarding is finished. Everything behind it goes with
                    // it: there is no way back into the flow, exactly as on the
                    // site, where all three paths then redirect to "/".
                    onDone = { navController.navigate(Destinations.FEED) { popUpTo(0) } },
                    onBack = { navController.popBackStack() },
                    onSignedOut = { navController.toSignIn(session) },
                )
            }

            // The five tabs' remaining screens, the bell and the profile.
            // They are destinations because the site has them, and they are
            // stubs because this build does not have them yet — which is a
            // statement about the build, not about the product. Each is
            // replaced by its real screen as it lands.
            // Write, Messages, Following, Notifications and the profile all
            // need an account on the site, and a signed-out reader following
            // one is sent to log in. That much is real here. What is behind
            // them is not built yet, and says so rather than pretending.
            composable(Destinations.FOLLOWING) {
                if (signedIn == null) {
                    LaunchedEffect(Unit) {
                        navController.navigate(Destinations.LOG_IN) {
                            popUpTo(Destinations.FOLLOWING) { inclusive = true }
                        }
                    }
                } else {
                    FollowingRoute(
                        source = people,
                        onWriter = { code -> navController.navigate(Destinations.profileOf(code)) },
                        onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                        onFindWriters = { navController.switchTo(Tab.SEARCH) },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                    )
                }
            }

            composable(
                route = Destinations.PROFILE_OF,
                arguments = listOf(navArgument("code") { type = NavType.StringType }),
                // The site's own profile path, so a shared link opens here.
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/id/{code}" }),
            ) { entry ->
                ProfileRoute(
                    code = entry.arguments?.getString("code").orEmpty(),
                    source = people,
                    onBack = { navController.backOrHome() },
                    onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                )
            }

            for ((route, title) in listOf(
                Destinations.WRITE to "Write",
                Destinations.MESSAGES to "Messages",
                Destinations.NOTIFICATIONS to "Notifications",
                Destinations.PROFILE to "Your profile",
            )) {
                composable(route) {
                    if (signedIn == null) {
                        LaunchedEffect(Unit) {
                            navController.navigate(Destinations.LOG_IN) {
                                popUpTo(route) { inclusive = true }
                            }
                        }
                    } else {
                        NotInThisBuild(title)
                    }
                }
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


/**
 * Where a reader goes the moment they are signed in.
 *
 * The site pushes "/" and lets `proxy.ts` re-route from there. There is no
 * gate between an app and its own screens, so the same question is asked
 * here — is anything still missing — and the answer decides between the
 * onboarding step they stopped at and the feed.
 *
 * A profile that cannot be read counts as NOT STARTED, not as finished. The
 * cost of the wrong guess is asymmetric: sending a finished reader to
 * onboarding shows them answers they already gave, while waving an unfinished
 * one through leaves them on a feed built from nothing.
 *
 * Everything behind is dropped — nobody should be able to press back into a
 * sign-in screen they have just left.
 */
private suspend fun NavHostController.afterSignIn(profiles: ProfileSource) {
    val profile = (profiles.profile() as? ProfileResult.Found)?.profile
    val step = OnboardingGate.firstMissingStep(profile)
    val target = if (step == null) Destinations.FEED else Destinations.onboarding(step)
    navigate(target) { popUpTo(0) }
}

/** A 401 from anywhere: the row is gone, so wipe and start again. */
private fun NavHostController.toSignIn(session: BookweenSession) {
    session.signOutLocally()
    navigate(Destinations.LOG_IN) { popUpTo(0) }
}


/** The site pings every 45 seconds while its tab is visible; so does this. */
private const val PRESENCE_INTERVAL_MILLIS = 45_000L
