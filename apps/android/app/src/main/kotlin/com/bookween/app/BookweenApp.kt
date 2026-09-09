package com.bookween.app

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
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
import com.bookween.core.network.WriteSource
import com.bookween.core.network.VerificationSource
import com.bookween.core.network.MessageSource
import com.bookween.core.model.MessageIdentity
import com.bookween.core.session.MessageIdentities
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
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
import com.bookween.feature.write.DraftsRoute
import com.bookween.feature.write.PublishRoute
import com.bookween.feature.write.VerificationPendingRoute
import com.bookween.feature.write.VerifyAuthorRoute
import com.bookween.feature.write.VerifyAuthorSheet
import com.bookween.feature.write.WriteEditorRoute
import com.bookween.feature.write.WritePreviewRoute
import com.bookween.feature.write.ApplicationSubmittedScreen
import com.bookween.feature.write.WriteEntry
import com.bookween.feature.write.decideWrite
import com.bookween.feature.messages.ChatsRoute
import com.bookween.feature.messages.DevicesRoute
import com.bookween.feature.messages.NewChatSheet
import com.bookween.feature.messages.ThreadRoute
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

    /**
     * The editor, at the site's own path.
     *
     * `/write` itself is NOT a destination here, and that is the site's shape
     * rather than a simplification: its `/write` route renders nothing at all
     * — `await requireWriterPage(); redirect(`/write/${uuidv7()}`)` — so a
     * press of Write mints an id and lands here. Building it as a screen, a
     * landing page or a drafts list would be wrong in three directions at
     * once.
     */
    const val WRITE_EDITOR = "write/{id}"
    const val WRITE_PUBLISH = "write/{id}/publish"
    const val WRITE_PREVIEW = "write/{id}/preview"

    /** The writer's unpublished articles. Session-gated on the site, not writer-gated. */
    const val DRAFTS = "drafts"

    /** One conversation, at the site's own path. */
    const val THREAD = "messages/{id}"

    fun thread(id: String) = "messages/$id"

    /**
     * The reader's own message devices.
     *
     * No deep link, and that absence is the honest signal: the SITE has no
     * device screen yet — `GET /api/v1/me/devices` and its DELETE exist and
     * nothing calls them. A `bookween.com/settings/devices` link would open a
     * 404 in a browser, so this route is reachable only from inside the app
     * until the web page exists.
     */
    const val DEVICES = "settings/devices"

    /** The application form, its waiting room and its receipt. */
    const val VERIFY_AUTHOR = "verify-author"
    const val VERIFY_AUTHOR_PENDING = "verify-author/pending"
    const val VERIFY_AUTHOR_SUBMITTED = "verify-author/submitted"

    fun writeEditor(id: String) = "write/$id"
    fun writePublish(id: String) = "write/$id/publish"
    fun writePreview(id: String) = "write/$id/preview"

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
    write: WriteSource,
    verification: VerificationSource,
    messages: MessageSource,
    identities: MessageIdentities,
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

    // The verification sheet is an OVERLAY, not a destination: on the site it
    // opens in place and the reader stays exactly where they were. And the
    // gate is asked on the TAP, never on mount — the bar is on every screen,
    // so a check per navigation would multiply the request count by every
    // move a reader makes, on a route with no rate limit to catch it.
    var verifySheet by remember { mutableStateOf(false) }
    var checkingWrite by remember { mutableStateOf(false) }
    var newChatSheet by remember { mutableStateOf(false) }

    // The message identity, made once per USER and never per install. Resolved
    // off the main thread because minting a P-256 key in the Keystore is not
    // instant, and re-read when the signed-in user changes so two accounts on
    // one phone never inherit each other's key.
    val userId = signedIn?.user?.userId
    var identity by remember(userId) { mutableStateOf<MessageIdentity?>(null) }
    LaunchedEffect(userId) {
        val id = userId ?: return@LaunchedEffect
        identity = withContext(Dispatchers.IO) { identities.identity(id) }
    }

    fun openWrite() {
        // A second tap while a check is running does nothing at all, silently
        // — the same re-entrancy guard `openWrite()` has, and the same absence
        // of a busy state.
        if (checkingWrite) return
        checkingWrite = true
        scope.launch {
            val entry = decideWrite(write, signedIn = signedIn != null)
            checkingWrite = false
            when (entry) {
                WriteEntry.SignIn -> navController.navigate(Destinations.LOG_IN)
                is WriteEntry.Editor -> navController.navigate(Destinations.writeEditor(entry.draftId))
                WriteEntry.Pending -> navController.navigate(Destinations.VERIFY_AUTHOR_PENDING)
                WriteEntry.Sheet -> verifySheet = true
            }
        }
    }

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
                BookweenBottomBar(
                    current = route,
                    onSelect = { tab ->
                        // Write is not a tab you land on. It asks the server
                        // and then decides, which is why it is the only one
                        // that does not switch.
                        if (tab == Tab.WRITE) openWrite() else navController.switchTo(tab)
                    },
                )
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

            composable(Destinations.MESSAGES) {
                if (signedIn == null) {
                    LaunchedEffect(Unit) {
                        navController.navigate(Destinations.LOG_IN) {
                            popUpTo(Destinations.MESSAGES) { inclusive = true }
                        }
                    }
                } else {
                    ChatsRoute(
                        source = messages,
                        identity = identity,
                        onOpen = { navController.navigate(Destinations.thread(it.id)) },
                        onNewChat = { newChatSheet = true },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                    )
                }
            }

            composable(
                route = Destinations.THREAD,
                arguments = listOf(navArgument("id") { type = NavType.StringType }),
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/messages/{id}" }),
            ) { entry ->
                ThreadRoute(
                    conversationId = entry.arguments?.getString("id").orEmpty(),
                    source = messages,
                    identity = identity,
                    onBack = { navController.backOrHome() },
                    onProfile = { code -> navController.navigate(Destinations.profileOf(code)) },
                    onSignedOut = { navController.toSignIn(session) },
                    // Blocked, deleted, or never ours. Back to the list rather
                    // than a screen that keeps asking for it.
                    onGone = {
                        navController.navigate(Destinations.MESSAGES) {
                            popUpTo(Destinations.MESSAGES) { inclusive = true }
                        }
                    },
                )
            }

            composable(Destinations.DEVICES) {
                DevicesRoute(
                    source = messages,
                    identity = identity,
                    onBack = { navController.backOrHome() },
                    onSignedOut = { navController.toSignIn(session) },
                )
            }

            for ((route, title) in listOf(
                Destinations.NOTIFICATIONS to "Notifications",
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

            composable(Destinations.PROFILE) {
                if (signedIn == null) {
                    LaunchedEffect(Unit) {
                        navController.navigate(Destinations.LOG_IN) {
                            popUpTo(Destinations.PROFILE) { inclusive = true }
                        }
                    }
                } else {
                    // The mobile web's profile popup with the one row this
                    // build can actually serve. "My Drafts" lives under
                    // "Writer tools" there, and it is not decoration: without
                    // an entry to /drafts a draft closed on a phone is a draft
                    // lost, which is the founder-reported bug the drafts list
                    // was written to fix. The rest of the popup says plainly
                    // that it is not here yet rather than showing dead rows.
                    ProfileMenuPlaceholder(
                        onDrafts = { navController.navigate(Destinations.DRAFTS) },
                        onDevices = { navController.navigate(Destinations.DEVICES) },
                    )
                }
            }

            composable(
                route = Destinations.WRITE_EDITOR,
                arguments = listOf(navArgument("id") { type = NavType.StringType }),
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/write/{id}" }),
            ) { entry ->
                WriteEditorRoute(
                    draftId = entry.arguments?.getString("id").orEmpty(),
                    write = write,
                    discovery = discovery,
                    onBack = { navController.backOrHome() },
                    onPublish = { id -> navController.navigate(Destinations.writePublish(id)) },
                    onSignedOut = { navController.toSignIn(session) },
                    // A 403 mid-session is the verification wall arriving
                    // between two keystrokes, not an error to retry.
                    onNotWriter = { navController.navigate(Destinations.VERIFY_AUTHOR) },
                )
            }

            composable(
                route = Destinations.WRITE_PUBLISH,
                arguments = listOf(navArgument("id") { type = NavType.StringType }),
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/write/{id}/publish" }),
            ) { entry ->
                val id = entry.arguments?.getString("id").orEmpty()
                PublishRoute(
                    draftId = id,
                    write = write,
                    discovery = discovery,
                    siteUrl = SITE,
                    onBack = { navController.backOrHome() },
                    onEditor = {
                        navController.navigate(Destinations.writeEditor(id)) {
                            popUpTo(Destinations.WRITE_PUBLISH) { inclusive = true }
                        }
                    },
                    onPreview = { navController.navigate(Destinations.writePreview(id)) },
                    onSignedOut = { navController.toSignIn(session) },
                    onNotWriter = { navController.navigate(Destinations.VERIFY_AUTHOR) },
                    onOpenArticle = { slug ->
                        navController.navigate(Destinations.article(slug)) { popUpTo(0) }
                    },
                    onWriteAnother = { openWrite() },
                )
            }

            composable(
                route = Destinations.WRITE_PREVIEW,
                arguments = listOf(navArgument("id") { type = NavType.StringType }),
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/write/{id}/preview" }),
            ) { entry ->
                WritePreviewRoute(
                    draftId = entry.arguments?.getString("id").orEmpty(),
                    write = write,
                    onBack = { navController.backOrHome() },
                )
            }

            composable(
                route = Destinations.DRAFTS,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/drafts" }),
            ) {
                if (signedIn == null) {
                    LaunchedEffect(Unit) {
                        navController.navigate(Destinations.LOG_IN) {
                            popUpTo(Destinations.DRAFTS) { inclusive = true }
                        }
                    }
                } else {
                    DraftsRoute(
                        write = write,
                        onBack = { navController.backOrHome() },
                        onOpen = { id -> navController.navigate(Destinations.writeEditor(id)) },
                        // "New Article" goes through the same gate the tab
                        // does — the site's button links to /write, which is
                        // the gate. A reader can reach this screen (it is
                        // session-gated, not writer-gated) and gets the sheet.
                        onNewArticle = { openWrite() },
                    )
                }
            }

            composable(
                route = Destinations.VERIFY_AUTHOR,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/verify-author" }),
            ) {
                VerifyAuthorRoute(
                    verification = verification,
                    onBack = { navController.backOrHome() },
                    onSubmitted = {
                        navController.navigate(Destinations.VERIFY_AUTHOR_SUBMITTED) {
                            popUpTo(Destinations.VERIFY_AUTHOR) { inclusive = true }
                        }
                    },
                    onSignedOut = { navController.toSignIn(session) },
                )
            }

            composable(
                route = Destinations.VERIFY_AUTHOR_PENDING,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/verify-author/pending" }),
            ) {
                VerificationPendingRoute(
                    write = write,
                    onGoBack = { navController.navigate(Destinations.FEED) { popUpTo(0) } },
                    // The site replaces to "/" when the application is no
                    // longer pending, so a decided applicant never sits in a
                    // waiting room they have left.
                    onNoLongerPending = {
                        navController.navigate(Destinations.FEED) { popUpTo(0) }
                    },
                )
            }

            composable(Destinations.VERIFY_AUTHOR_SUBMITTED) {
                ApplicationSubmittedScreen(
                    onDone = { navController.navigate(Destinations.FEED) { popUpTo(0) } },
                )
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

    // Over everything, including the bars — the site's sheet is z-220 and the
    // reader stays on the screen they were on.
    if (newChatSheet) {
        NewChatSheet(
            discovery = discovery,
            messages = messages,
            onDismiss = { newChatSheet = false },
            onStarted = { id ->
                newChatSheet = false
                navController.navigate(Destinations.thread(id))
            },
        )
    }

    if (verifySheet) {
        VerifyAuthorSheet(
            onDismiss = { verifySheet = false },
            onApply = {
                // Closed BEFORE navigating. The web's button pushes the route
                // and never calls onClose, relying on the host unmounting;
                // ported literally that leaves a sheet sitting over the
                // application form.
                verifySheet = false
                navController.navigate(Destinations.VERIFY_AUTHOR)
            },
        )
    }
}

/**
 * The profile destination, honestly.
 *
 * The mobile web's avatar opens a popup of rows — Saved Articles, Friends, My
 * Memberships, then a "Writer tools" section, then Settings and help. One of
 * those rows has a screen in this build. It is here rather than hidden until
 * the whole popup lands, because the drafts list is unreachable without it and
 * an unreachable screen is the bug it was written to fix.
 */
@Composable
private fun ProfileMenuPlaceholder(onDrafts: () -> Unit, onDevices: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        BasicText(
            text = ArticleText.build(
                listOf(Inline("Writer tools")),
                pairing = BookweenFonts.Interface,
                baseWeight = FontWeight.W700,
            ),
            style = TextStyle(
                fontSize = 11.sp,
                fontWeight = FontWeight.W700,
                color = BookweenPalette.textFaint,
            ),
        )
        MenuRow("My Drafts", DRAFTS_LINK_TAG, onDrafts)
        // Ahead of the website on purpose: the app is the first client that
        // can make the ten-device cap bite — a browser is one device forever,
        // while an install, a reinstall and a clear-data are three — so it is
        // also the first that owes a reader a way to see and retire them.
        MenuRow("Your devices", DEVICES_LINK_TAG, onDevices)
        BasicText(
            text = ArticleText.build(
                listOf(Inline("The rest of your profile is not in this build of the app yet.")),
                pairing = BookweenFonts.Interface,
            ),
            style = TextStyle(
                fontSize = 13.sp,
                lineHeight = 19.sp,
                color = BookweenPalette.textMuted,
            ),
        )
    }
}

@Composable
private fun MenuRow(label: String, tag: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp)
            .testTag(tag),
    ) {
        BasicText(
            text = ArticleText.build(
                listOf(Inline(label)),
                pairing = BookweenFonts.Interface,
                baseWeight = FontWeight.W600,
            ),
            style = TextStyle(
                fontSize = 15.sp,
                fontWeight = FontWeight.W600,
                color = BookweenPalette.text,
            ),
        )
    }
}

const val DRAFTS_LINK_TAG = "profile:drafts"
const val DEVICES_LINK_TAG = "profile:devices"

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
