package com.bookween.app

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.rememberCoroutineScope
import androidx.lifecycle.compose.collectAsStateWithLifecycle as collectAsState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.nestedscroll.nestedScroll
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
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import com.bookween.core.network.AccountSource
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.FeedSource
import com.bookween.core.network.PeopleSource
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.mutableIntStateOf
import com.bookween.core.network.AvatarResult
import com.bookween.core.network.ProfileCodeResult
import com.bookween.core.network.ProfileReadResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.WriteSource
import com.bookween.core.network.VerificationSource
import com.bookween.core.network.EngagementSource
import com.bookween.core.network.NotificationSource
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
import com.bookween.feature.account.AccountMenu
import com.bookween.feature.account.AccountSecurityRoute
import com.bookween.feature.account.BlockedUsersRoute
import com.bookween.feature.account.DataPrivacyRoute
import com.bookween.feature.account.EditProfileRoute
import com.bookween.feature.account.NotificationPreferencesRoute
import com.bookween.feature.account.PolicyRoute
import com.bookween.feature.account.AboutScreen
import com.bookween.feature.account.EarningsRoute
import com.bookween.feature.account.FeedbackKind
import com.bookween.feature.account.FeedbackRoute
import com.bookween.feature.account.HelpScreen
import com.bookween.feature.account.MembershipsRoute
import com.bookween.feature.account.SavedArticlesRoute
import com.bookween.feature.account.SeriesRoute
import com.bookween.feature.account.FriendsRoute
import com.bookween.feature.account.NotificationsRoute
import com.bookween.feature.account.SettingsRoute
import com.bookween.feature.people.ProfileRoute
import com.bookween.feature.discover.HubRoute
import com.bookween.feature.discover.SearchRoute
import com.bookween.feature.feed.FeedRoute
import com.bookween.feature.feed.PostCard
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

    /** The settings hub, and every screen its rows land on. All at the site's paths. */
    const val SETTINGS = "settings"
    const val SETTINGS_PROFILE = "settings/profile"
    const val SETTINGS_ACCOUNT = "settings/account"
    const val SETTINGS_NOTIFICATIONS = "settings/notifications"

    /**
     * Settings › Language and Settings › Interests.
     *
     * Their own routes rather than the onboarding steps, because the SITE's
     * rows are their own pages for a reason a link cannot get around:
     * `proxy.ts` closes the onboarding steps the moment all three answers
     * exist, so a row pointing at one dumped the reader on the home page.
     * The picker is the same one either way.
     */
    const val SETTINGS_LANGUAGE = "settings/language"
    const val SETTINGS_INTERESTS = "settings/interests"
    const val SETTINGS_BLOCKED = "settings/blocked"
    const val SETTINGS_DATA_PRIVACY = "settings/data-privacy"

    /**
     * The country and region picker, reached from Edit Profile.
     *
     * The site draws the picker inline in its profile form; the app already
     * has it as a screen — onboarding's third step — and reaching it from a
     * row costs one tap and no second copy of a picker with a search field, a
     * bottom sheet and diacritic folding in it. No deep link: the SITE has no
     * such page, so a bookween.com/settings/location link would open a 404.
     */
    const val SETTINGS_LOCATION = "settings/location"

    /**
     * The twelve written policies.
     *
     * FIVE routes rather than one, for the reason spelled out above CATEGORY:
     * a deep link can only fill an argument the URL actually carries.
     * `/policies/{slug}` carries one; `/terms`, `/privacy`, `/data-controls`
     * and `/security` carry nothing, so each is its own literal route asking
     * the endpoint for its own key.
     */
    const val POLICY = "policies/{slug}"
    const val TERMS = "terms"
    const val PRIVACY = "privacy"
    const val DATA_CONTROLS = "data-controls"
    const val SECURITY = "security"

    fun policy(slug: String) = when (slug) {
        "terms", "privacy", "data-controls", "security" -> slug
        else -> "policies/$slug"
    }

    /** The reader's friends and the requests waiting on them. */
    const val FRIENDS = "friends"

    // The account menu's own screens. Each one is a page on the site, and
    // each one used to open a browser from the app.
    const val BOOKMARKS = "bookmarks"
    const val MEMBERSHIPS = "memberships"
    const val SERIES = "series"
    const val EARNINGS = "monetization"
    const val HELP = "help"
    const val REQUEST_FEATURE = "help/request-feature"
    const val REPORT_PROBLEM = "help/report-problem"
    const val ABOUT = "about"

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

    /**
     * One hub, by kind and slug. The kind is a literal in the route for the
     * reason spelled out above CATEGORY, so this builds the same two strings
     * those constants declare and cannot invent a third.
     */
    fun hub(kind: String, slug: String) = "hub/$kind/$slug"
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
    engagement: EngagementSource,
    notifications: NotificationSource,
    /** The account menu's screens — saved articles, memberships, series, earnings. */
    account: AccountSource,
    navController: NavHostController = rememberNavController(),
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val current by navController.currentBackStackEntryAsState()
    val route = current?.destination?.route
    val state by session.state.collectAsState()
    val chrome = isTopLevel(route)

    // The opening screen: the mark drawing itself while the app finds out who
    // is signed in. It leaves when BOTH are true — the session has answered,
    // and the animation has had one full pass. The second half is deliberate:
    // a session restore off a warm disk takes 30ms, and a logo that flashes
    // for 30ms is worse than no logo at all.
    var restored by remember { mutableStateOf(false) }
    var opening by remember { mutableStateOf(true) }

    // The bar gets out of the way while the reader is going down a list, and
    // comes back the moment they go up — what `mobile-bottom-nav.tsx` does.
    val barVisibility = rememberChromeVisibility()

    // What a tab's list leaves under its last item so the bar has something to
    // sit over rather than something to hide. The site's own `pb` on the page,
    // plus the phone's gesture inset, which the site has no equivalent of.
    val tabBottomInset = if (chrome) {
        BOTTOM_BAR_HEIGHT + WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    } else {
        0.dp
    }
    LaunchedEffect(route) {
        // A tab that has just been switched to starts at the top, and the
        // site's bar is shown at the top. Without this, leaving a tab
        // mid-scroll would arrive at the next one with the bar still gone.
        barVisibility.show()
    }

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

    // The reader's OWN profile code and picture.
    //
    // The code is the only way an app can open its own profile —
    // `/api/v1/users/{code}` takes a code and nothing else — and the picture
    // is what the header draws. Both are read once per signed-in reader; the
    // picture is re-read after an upload so the header changes with it.
    var myCode by remember(userId) { mutableStateOf<String?>(null) }
    var myImage by remember(userId) { mutableStateOf<String?>(null) }
    // The account menu draws the reader's own name and splits its Writer
    // Tools section on a verification, so both are read with the code rather
    // than fetched again when the menu opens — the menu must be instant.
    var myName by remember(userId) { mutableStateOf("") }
    var iAmWriter by remember(userId) { mutableStateOf(false) }
    var avatarReload by remember(userId) { mutableIntStateOf(0) }
    LaunchedEffect(userId, avatarReload) {
        if (userId == null) {
            myCode = null
            myImage = null
            myName = ""
            iAmWriter = false
            return@LaunchedEffect
        }
        val found = profiles.profileCode() as? ProfileCodeResult.Found ?: return@LaunchedEffect
        iAmWriter = found.verifiedCategory != null
        val code = found.code ?: return@LaunchedEffect
        myCode = code
        val mine = (people.profile(code) as? ProfileReadResult.Found)?.profile
        myImage = mine?.image
        myName = mine?.name.orEmpty()
    }

    // The account menu, and the sign-out it can start.
    var accountMenu by remember { mutableStateOf(false) }
    var signingOut by remember { mutableStateOf(false) }

    // The avatar picker. One launcher for the whole app, because there is one
    // avatar; the upload replaces `user.image` in the same request.
    var avatarError by remember { mutableStateOf<String?>(null) }
    var uploadingAvatar by remember { mutableStateOf(false) }
    val avatarPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent(),
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            val bytes = withContext(Dispatchers.IO) {
                runCatching {
                    context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                }.getOrNull()
            } ?: return@launch
            uploadingAvatar = true
            when (
                val result = profiles.uploadAvatar(
                    bytes = bytes,
                    filename = uri.lastPathSegment?.substringAfterLast('/') ?: "avatar",
                    mimeType = context.contentResolver.getType(uri) ?: "image/jpeg",
                )
            ) {
                is AvatarResult.Uploaded -> {
                    myImage = result.url
                    // Re-read so the profile screen behind the picker shows
                    // the new picture too, rather than the one it loaded with.
                    avatarReload += 1
                    avatarError = null
                }
                is AvatarResult.Refused -> avatarError = result.message
                is AvatarResult.Offline ->
                    avatarError = "You appear to be offline. The picture was not changed."
                AvatarResult.NotAuthenticated -> navController.toSignIn(session)
                is AvatarResult.Failed -> avatarError = "Couldn't change your picture."
            }
            uploadingAvatar = false
        }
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
        val user = (session.state.value as? SessionState.SignedIn)?.user
        restored = true
        user ?: return@LaunchedEffect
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

    LaunchedEffect(Unit) {
        // Both waits at once, not one after the other: one full pass of the
        // mark, and the session's own answer — so a slow network costs nothing
        // extra and a fast one still shows the animation.
        //
        // The session wait is CAPPED. `restore()` can be a network call, and a
        // request that hangs must not be able to hold the app on its opening
        // screen; past the cap the app opens on whatever it knows, which is
        // what it would have done with no splash at all.
        val pass = launch { delay(OPENING_MILLIS) }
        withTimeoutOrNull(OPENING_CAP_MILLIS) { snapshotFlow { restored }.first { it } }
        pass.join()
        opening = false
    }

    // The only writer of user.lastSeenAt. Foreground-only and signed-in-only:
    // it stops when this composition leaves, so a backgrounded app does not
    // keep claiming its reader is online. Without it every Android reader is
    // permanently offline in every other reader's strip — a wrong answer
    // nobody would think to look for.
    //
    // Under the lifecycle, not a bare LaunchedEffect. A composition survives
    // the activity being stopped, so the loop went on posting every 45 seconds
    // from the background: a reader who put the phone in their pocket stayed
    // "Active now" to everyone else indefinitely. `repeatOnLifecycle(STARTED)`
    // stops it when the app leaves the screen and starts it again on return,
    // which is what "online" is supposed to mean.
    val lifecycleOwner = LocalLifecycleOwner.current
    LaunchedEffect(signedIn != null, lifecycleOwner) {
        if (signedIn == null) return@LaunchedEffect
        lifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                people.heartbeat()
                kotlinx.coroutines.delay(PRESENCE_INTERVAL_MILLIS)
            }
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
                    avatarUrl = myImage,
                    onLogo = { navController.switchTo(Tab.HOME) },
                    onNotifications = { navController.navigate(Destinations.NOTIFICATIONS) },
                    // The site's avatar opens the account menu; going
                    // straight to the profile is one of the twelve rows in
                    // it, not the whole thing.
                    onProfile = { accountMenu = true },
                )
            }
        },
    ) { bars ->
        // The bar is NOT the Scaffold's `bottomBar`, and that is the whole
        // point: a slot reserves its space in the layout, so a bar that slides
        // away leaves a band of empty canvas where it was — 94dp of it, which
        // is what the founder photographed on 2026-09-10. The site's bar is
        // `fixed`; the page runs the full height underneath it and carries its
        // own padding-bottom so the last card can still be read. This is that,
        // and `tabBottomInset` is that padding.
        Box(modifier = Modifier.fillMaxSize()) {
        Column(modifier = Modifier.fillMaxSize()) {
        avatarError?.let { message ->
            // The picker is app-wide, so its refusal is too — "Image is too
            // large (max 4MB)" belongs where the reader is, not inside a
            // screen that may already have been left.
            BasicText(
                text = ArticleText.build(
                    listOf(Inline(message)),
                    pairing = BookweenFonts.Interface,
                ),
                style = TextStyle(fontSize = 12.sp, color = BookweenPalette.error),
                modifier = Modifier
                    .padding(bars)
                    .fillMaxWidth()
                    .clickable { avatarError = null }
                    .padding(horizontal = 20.dp, vertical = 8.dp),
            )
        }
        NavHost(
            navController = navController,
            startDestination = Destinations.FEED,
            // padding makes room for the bars; consumeWindowInsets tells the
            // screens inside that the system insets are already paid for.
            // Without the second, a Scaffold inside adds them again and every
            // list ends a gesture bar's height above the tabs.
            modifier = Modifier
                .padding(bars)
                .consumeWindowInsets(bars)
                // Every scroll inside every tab reaches the chrome here, so no
                // screen has to know the bar exists.
                .nestedScroll(barVisibility.nestedScroll)
                .weight(1f),
        ) {
            composable(Destinations.FEED) {
                FeedRoute(
                    source = feed,
                    // Not decoration: the two cursors are not interchangeable.
                    // `getHomeFeedPage` IGNORES `offset` for a session and
                    // pages by the ids already shown, so a signed-in reader
                    // left on the offset cursor got the same ranked page for
                    // every "load more" — every card filtered out as a
                    // duplicate, nothing appended, the feed stuck on page one
                    // with no error to see. Left at the default, this was that.
                    signedIn = signedIn != null,
                    bottomInset = tabBottomInset,
                    onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                )
            }

            composable(Destinations.SEARCH) {
                SearchRoute(
                    source = discovery,
                    people = people,
                    bottomInset = tabBottomInset,
                    onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                    onWriter = { code -> navController.navigate(Destinations.profileOf(code)) },
                    onBack = { navController.backOrHome() },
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
                        bottomInset = tabBottomInset,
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
                    signedIn = signedIn != null,
                    onSignIn = { navController.navigate(Destinations.LOG_IN) },
                    code = entry.arguments?.getString("code").orEmpty(),
                    source = people,
                    // The tap-to-edit sheets write through this: without it
                    // saving a bio, removing a photo and setting a membership
                    // price all failed with "try again" and no request sent.
                    profiles = profiles,
                    myCode = myCode,
                    // Your own articles carry the author's kebab — Edit and
                    // Delete, as the site's cards do. `write` is what deletes;
                    // the route only draws the menu on your own profile.
                    write = write,
                    onEditArticle = { id -> navController.navigate(Destinations.writeEditor(id)) },
                    onBack = { navController.backOrHome() },
                    onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                    // Tap-to-edit: the photo opens the picker, the bio saves
                    // in the sheet, and the location is the one field with a
                    // screen of its own — the onboarding step, where the
                    // country and region pickers already live.
                    onPickAvatar = { avatarPicker.launch("image/*") },
                    onEditLocation = { navController.navigate(Destinations.ONBOARDING_LOCATION) },
                    onShare = { code, name -> share(context, "$SITE/id/$code", name) },
                    // The Series tab LISTS a writer's shelves, which is the
                    // profile's job and is what this fixes. Opening one is
                    // not: there is no native series screen, and no public
                    // endpoint to build one from — /api/series/* is the
                    // writer's own management API, scoped to their session,
                    // so it cannot serve a visitor someone else's series. So
                    // a tap opens the real page on the site rather than a
                    // screen that would have to invent its contents.
                    onSeries = { id -> openUrl(context, "$SITE/series/$id") },
                    onOpenUrl = { url -> openUrl(context, url) },
                    // Creating and reordering series is /series, and adding a
                    // Books/Portfolio/Services item needs a cover upload —
                    // two screens this app does not have, so both open the
                    // real page rather than a control that does nothing.
                    onManageSeries = { openUrl(context, "$SITE/series") },
                    onAddService = {
                        openUrl(context, "$SITE/id/${entry.arguments?.getString("code").orEmpty()}?tab=services")
                    },
                    // Someone else's card: Paddle's checkout, and the offer
                    // page the site states it on, are both on the site.
                    onMembership = { code, join ->
                        openUrl(context, "$SITE/memberships/$code" + if (join) "/join" else "")
                    },
                    onMessage = { userId ->
                        scope.launch {
                            // Find-or-create, so messaging someone you already
                            // talk to opens the thread you have.
                            messages.startConversation(userId)?.let {
                                navController.navigate(Destinations.thread(it))
                            }
                        }
                    },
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
                        bottomInset = tabBottomInset,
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

            composable(Destinations.NOTIFICATIONS) {
                if (signedIn == null) {
                    LaunchedEffect(Unit) {
                        navController.navigate(Destinations.LOG_IN) {
                            popUpTo(Destinations.NOTIFICATIONS) { inclusive = true }
                        }
                    }
                } else {
                    NotificationsRoute(
                        source = notifications,
                        people = people,
                        onBack = { navController.backOrHome() },
                        onArticle = { id -> navController.navigate(Destinations.article(id)) },
                        onProfile = { code -> navController.navigate(Destinations.profileOf(code)) },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                    )
                }
            }

            composable(
                route = Destinations.SETTINGS,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/settings" }),
            ) {
                if (signedIn == null) {
                    LaunchedEffect(Unit) {
                        navController.navigate(Destinations.LOG_IN) {
                            popUpTo(Destinations.SETTINGS) { inclusive = true }
                        }
                    }
                } else {
                    SettingsRoute(
                        profiles = profiles,
                        name = myName.ifBlank { signedIn.user.name },
                        email = signedIn.user.email,
                        image = myImage,
                        onBack = { navController.backOrHome() },
                        onEditProfile = { navController.navigate(Destinations.SETTINGS_PROFILE) },
                        onAccount = { navController.navigate(Destinations.SETTINGS_ACCOUNT) },
                        // One picker, its own door: the same chips as the
                        // onboarding step, at the settings path, because the
                        // gate closes the step itself once it is answered.
                        onLanguage = { navController.navigate(Destinations.SETTINGS_LANGUAGE) },
                        onInterests = { navController.navigate(Destinations.SETTINGS_INTERESTS) },
                        onNotifications = {
                            navController.navigate(Destinations.SETTINGS_NOTIFICATIONS)
                        },
                        onBlocked = { navController.navigate(Destinations.SETTINGS_BLOCKED) },
                        onDataPrivacy = {
                            navController.navigate(Destinations.SETTINGS_DATA_PRIVACY)
                        },
                        onPolicy = { key -> navController.navigate(Destinations.policy(key)) },
                        onSignedOut = { navController.toSignIn(session) },
                    )
                }
            }

            composable(
                route = Destinations.SETTINGS_PROFILE,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/settings/profile" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.SETTINGS_PROFILE) {
                    EditProfileRoute(
                        profiles = profiles,
                        name = myName.ifBlank { signedIn?.user?.name.orEmpty() },
                        image = myImage,
                        uploadingPhoto = uploadingAvatar,
                        onBack = { navController.backOrHome() },
                        onPhoto = { avatarPicker.launch("image/*") },
                        onLocation = { navController.navigate(Destinations.SETTINGS_LOCATION) },
                        // The header's avatar and the account menu both draw
                        // this name, so a rename that only reached the server
                        // would leave the app showing the old one until relaunch.
                        onNameChanged = { myName = it },
                        onSignedOut = { navController.toSignIn(session) },
                    )
                }
            }

            composable(
                route = Destinations.SETTINGS_LANGUAGE,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/settings/language" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.SETTINGS_LANGUAGE) {
                    LanguageRoute(
                        profiles = profiles,
                        inSettings = true,
                        // Back to Settings, not on to the location step: this
                        // is the picker being reused, not onboarding.
                        onNext = { navController.popBackStack() },
                        onBack = { navController.popBackStack() },
                        onSignedOut = { navController.toSignIn(session) },
                    )
                }
            }

            composable(
                route = Destinations.SETTINGS_INTERESTS,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/settings/interests" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.SETTINGS_INTERESTS) {
                    InterestsRoute(
                        profiles = profiles,
                        inSettings = true,
                        onNext = { navController.popBackStack() },
                        onBack = { navController.popBackStack() },
                        onSignedOut = { navController.toSignIn(session) },
                    )
                }
            }

            composable(Destinations.SETTINGS_LOCATION) {
                SignedInOnly(signedIn, navController, Destinations.SETTINGS_LOCATION) {
                    LocationRoute(
                        profiles = profiles,
                        // Back to Edit Profile, not on to the feed: this is the
                        // onboarding step being reused, not onboarding.
                        onDone = { navController.popBackStack() },
                        onBack = { navController.popBackStack() },
                        onSignedOut = { navController.toSignIn(session) },
                    )
                }
            }

            composable(
                route = Destinations.SETTINGS_ACCOUNT,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/settings/account" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.SETTINGS_ACCOUNT) {
                    AccountSecurityRoute(
                        account = account,
                        email = signedIn?.user?.email.orEmpty(),
                        onBack = { navController.backOrHome() },
                        // The stored session still carries the old address
                        // until it is re-read, and the hub shows that address.
                        onEmailChanged = { scope.launch { session.refresh() } },
                        onSignedOut = { navController.toSignIn(session) },
                    )
                }
            }

            composable(
                route = Destinations.SETTINGS_NOTIFICATIONS,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/settings/notifications" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.SETTINGS_NOTIFICATIONS) {
                    NotificationPreferencesRoute(
                        profiles = profiles,
                        onBack = { navController.backOrHome() },
                        onSignedOut = { navController.toSignIn(session) },
                    )
                }
            }

            composable(
                route = Destinations.SETTINGS_BLOCKED,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/settings/blocked" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.SETTINGS_BLOCKED) {
                    BlockedUsersRoute(
                        account = account,
                        onBack = { navController.backOrHome() },
                        onProfile = { code -> navController.navigate(Destinations.profileOf(code)) },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                    )
                }
            }

            composable(
                route = Destinations.SETTINGS_DATA_PRIVACY,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/settings/data-privacy" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.SETTINGS_DATA_PRIVACY) {
                    DataPrivacyRoute(
                        account = account,
                        onBack = { navController.backOrHome() },
                        onProfile = { navController.navigate(Destinations.SETTINGS_PROFILE) },
                        onNotifications = {
                            navController.navigate(Destinations.SETTINGS_NOTIFICATIONS)
                        },
                        onBlocked = { navController.navigate(Destinations.SETTINGS_BLOCKED) },
                        onBookmarks = { navController.navigate(Destinations.BOOKMARKS) },
                        onDevices = { navController.navigate(Destinations.DEVICES) },
                        onPolicy = { key -> navController.navigate(Destinations.policy(key)) },
                        onDeleted = {
                            // The account is gone. Whatever this device still
                            // holds is a token for nothing, so it goes too.
                            scope.launch { session.signOut() }
                            navController.navigate(Destinations.FEED) { popUpTo(0) }
                        },
                        onSignedOut = { navController.toSignIn(session) },
                    )
                }
            }

            // The twelve written policies. Public, like the pages: a reader
            // can open the Terms before they have an account.
            composable(
                route = Destinations.POLICY,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/policies/{slug}" }),
            ) { entry ->
                PolicyRoute(
                    key = entry.arguments?.getString("slug").orEmpty(),
                    account = account,
                    onBack = { navController.backOrHome() },
                    onRelated = { key -> navController.navigate(Destinations.policy(key)) },
                )
            }
            for (standalone in listOf(
                Destinations.TERMS,
                Destinations.PRIVACY,
                Destinations.DATA_CONTROLS,
                Destinations.SECURITY,
            )) {
                composable(
                    route = standalone,
                    deepLinks = listOf(navDeepLink { uriPattern = "$SITE/$standalone" }),
                ) {
                    PolicyRoute(
                        key = standalone,
                        account = account,
                        onBack = { navController.backOrHome() },
                        onRelated = { key -> navController.navigate(Destinations.policy(key)) },
                    )
                }
            }

            composable(
                route = Destinations.FRIENDS,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/friends" }),
            ) {
                if (signedIn == null) {
                    LaunchedEffect(Unit) {
                        navController.navigate(Destinations.LOG_IN) {
                            popUpTo(Destinations.FRIENDS) { inclusive = true }
                        }
                    }
                } else {
                    FriendsRoute(
                        people = people,
                        onBack = { navController.backOrHome() },
                        onProfile = { code -> navController.navigate(Destinations.profileOf(code)) },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                    )
                }
            }

            // ---- the account menu's screens --------------------------------
            //
            // Deep links to match: every one of these is a real page on the
            // site, so a shared link opens the app's screen rather than the
            // browser. DeepLinkTest holds the manifest to this list.

            composable(
                route = Destinations.BOOKMARKS,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/bookmarks" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.BOOKMARKS) {
                    SavedArticlesRoute(
                        account = account,
                        engagement = engagement,
                        onBack = { navController.backOrHome() },
                        onOpen = { post ->
                            navController.navigate(Destinations.article(post.slug ?: post.id))
                        },
                        onExplore = { navController.switchTo(Tab.HOME) },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                    )
                }
            }

            composable(
                route = Destinations.MEMBERSHIPS,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/memberships" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.MEMBERSHIPS) {
                    MembershipsRoute(
                        account = account,
                        onBack = { navController.backOrHome() },
                        onWriter = { code -> navController.navigate(Destinations.profileOf(code)) },
                        onExplore = { navController.switchTo(Tab.HOME) },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                    )
                }
            }

            composable(
                route = Destinations.SERIES,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/series" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.SERIES) {
                    SeriesRoute(
                        account = account,
                        onBack = { navController.backOrHome() },
                        // Renaming, reordering and deleting a series are four
                        // screens this app has not ported, so opening one is
                        // still the site's page rather than a half-built one.
                        onOpen = { id -> openUrl(context, "$SITE/series/$id/manage") },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                        onNotAWriter = { navController.navigate(Destinations.VERIFY_AUTHOR) },
                    )
                }
            }

            composable(
                route = Destinations.EARNINGS,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/monetization" }),
            ) {
                SignedInOnly(signedIn, navController, Destinations.EARNINGS) {
                    EarningsRoute(
                        account = account,
                        onBack = { navController.backOrHome() },
                        // Withdrawing is a payout account, an amount and a
                        // confirmation — three screens, and no payout provider
                        // is connected to any of them yet.
                        onWithdraw = { openUrl(context, "$SITE/monetization/withdraw") },
                        onMembers = { openUrl(context, "$SITE/monetization/members") },
                        onVerify = { navController.navigate(Destinations.VERIFY_AUTHOR) },
                        onSignedOut = { navController.toSignIn(session) },
                        onNeedsVerification = {
                            navController.navigate(Destinations.VERIFY_EMAIL) { popUpTo(0) }
                        },
                    )
                }
            }

            composable(
                route = Destinations.HELP,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/help" }),
            ) {
                HelpScreen(
                    onBack = { navController.backOrHome() },
                    onEmailSupport = { openUrl(context, "mailto:support@bookween.com") },
                )
            }

            composable(
                route = Destinations.REQUEST_FEATURE,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/help/request-feature" }),
            ) {
                FeedbackRoute(
                    kind = FeedbackKind.FEATURE,
                    account = account,
                    onBack = { navController.backOrHome() },
                    onHome = { navController.switchTo(Tab.HOME) },
                    onSignedOut = { navController.toSignIn(session) },
                )
            }

            composable(
                route = Destinations.REPORT_PROBLEM,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/help/report-problem" }),
            ) {
                FeedbackRoute(
                    kind = FeedbackKind.PROBLEM,
                    account = account,
                    onBack = { navController.backOrHome() },
                    onHome = { navController.switchTo(Tab.HOME) },
                    onSignedOut = { navController.toSignIn(session) },
                )
            }

            composable(
                route = Destinations.ABOUT,
                deepLinks = listOf(navDeepLink { uriPattern = "$SITE/about" }),
            ) {
                AboutScreen(onBack = { navController.backOrHome() })
            }

            composable(Destinations.PROFILE) {
                if (signedIn == null) {
                    LaunchedEffect(Unit) {
                        navController.navigate(Destinations.LOG_IN) {
                            popUpTo(Destinations.PROFILE) { inclusive = true }
                        }
                    }
                } else if (myCode != null) {
                    // The reader's own profile is the SAME screen everyone
                    // else's is — the site works that way too. What differs is
                    // the row of buttons, and the screen decides that from the
                    // code rather than from a flag someone has to remember to
                    // pass.
                    ProfileRoute(
                        code = myCode.orEmpty(),
                        source = people,
                        profiles = profiles,
                        myCode = myCode,
                        write = write,
                        onEditArticle = { id -> navController.navigate(Destinations.writeEditor(id)) },
                        onBack = { navController.backOrHome() },
                        onOpen = { post ->
                            navController.navigate(Destinations.article(post.slug ?: post.id))
                        },
                        onPickAvatar = { avatarPicker.launch("image/*") },
                        onEditLocation = {
                            navController.navigate(Destinations.ONBOARDING_LOCATION)
                        },
                        onShare = { code, name -> share(context, "$SITE/id/$code", name) },
                        // The Series tab LISTS a writer's shelves, which is the
                    // profile's job and is what this fixes. Opening one is
                    // not: there is no native series screen, and no public
                    // endpoint to build one from — /api/series/* is the
                    // writer's own management API, scoped to their session,
                    // so it cannot serve a visitor someone else's series. So
                    // a tap opens the real page on the site rather than a
                    // screen that would have to invent its contents.
                    onSeries = { id -> openUrl(context, "$SITE/series/$id") },
                        onOpenUrl = { url -> openUrl(context, url) },
                        onManageSeries = { openUrl(context, "$SITE/series") },
                        onAddService = {
                            openUrl(context, "$SITE/id/$myCode?tab=services")
                        },
                        // Your own card opens the price sheet in place; this
                        // is only reached for someone else's, which your own
                        // profile never shows.
                        onMembership = { code, join ->
                            openUrl(context, "$SITE/memberships/$code" + if (join) "/join" else "")
                        },
                    )
                } else {
                    // No code yet: either it is still being read, or this
                    // account genuinely has no `profile.code` and there is no
                    // profile page to open. Settings is reachable either way,
                    // and it is where everything else lives.
                    ProfileUnavailable(onSettings = { navController.navigate(Destinations.SETTINGS) })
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
                    // For one answer only: whether this writer's membership is
                    // open, which is what decides if member-only may be picked.
                    profiles = profiles,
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
                    engagement = engagement,
                    people = people,
                    signedIn = signedIn != null,
                    onBack = { navController.backOrHome() },
                    onShare = { url, title -> share(context, url, title) },
                    onProfile = { code -> navController.navigate(Destinations.profileOf(code)) },
                    onSignIn = { navController.navigate(Destinations.LOG_IN) },
                    // The one card, handed to the reader from here — the graph
                    // is the one place that sees both modules, and it is also
                    // the only place that knows where a card should navigate.
                    relatedCard = { post ->
                        PostCard(post) {
                            navController.navigate(Destinations.article(post.slug ?: post.id))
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
                        onBack = { navController.backOrHome() },
                        onOpen = { post -> navController.navigate(Destinations.article(post.slug ?: post.id)) },
                        // A category's topic chips, which is how the site
                        // itself gets a reader from a category into a topic.
                        onTopic = { topic -> navController.navigate(Destinations.hub("topic", topic)) },
                    )
                }
            }
        }
        }
        if (chrome) {
            BookweenBottomBar(
                current = route,
                hidden = barVisibility.hidden,
                modifier = Modifier.align(Alignment.BottomCenter),
                onSelect = { tab ->
                    // Write is not a tab you land on. It asks the server
                    // and then decides, which is why it is the only one
                    // that does not switch.
                    if (tab == Tab.WRITE) openWrite() else navController.switchTo(tab)
                },
            )
        }
        }
    }

    // Over everything, including the account menu: nothing underneath is
    // reachable yet, and the reader has not asked for anything.
    if (opening) {
        OpeningScreen()
    }

    // Over everything, including the bars — the site's popup is z-220 and the
    // reader stays on the screen they were on.
    if (accountMenu) {
        // Back closes it, exactly as Escape does on the site, and before it
        // reaches the navigation stack behind.
        BackHandler { accountMenu = false }
        AccountMenu(
            name = myName,
            image = myImage,
            isWriter = iAmWriter,
            signingOut = signingOut,
            onDismiss = { accountMenu = false },
            onProfile = { accountMenu = false; navController.navigate(Destinations.PROFILE) },
            onFriends = { accountMenu = false; navController.navigate(Destinations.FRIENDS) },
            onDrafts = { accountMenu = false; navController.navigate(Destinations.DRAFTS) },
            onSettings = { accountMenu = false; navController.navigate(Destinations.SETTINGS) },
            // Every row opens a screen in the app. They opened a BROWSER for
            // one day, which is what the founder saw on 2026-09-09: leaving
            // the app is not "the same as the mobile web", it is leaving.
            onSaved = { accountMenu = false; navController.navigate(Destinations.BOOKMARKS) },
            onMemberships = { accountMenu = false; navController.navigate(Destinations.MEMBERSHIPS) },
            onSeries = { accountMenu = false; navController.navigate(Destinations.SERIES) },
            onEarnings = { accountMenu = false; navController.navigate(Destinations.EARNINGS) },
            onHelp = { accountMenu = false; navController.navigate(Destinations.HELP) },
            onRequestFeature = {
                accountMenu = false
                navController.navigate(Destinations.REQUEST_FEATURE)
            },
            onReportProblem = {
                accountMenu = false
                navController.navigate(Destinations.REPORT_PROBLEM)
            },
            onAbout = { accountMenu = false; navController.navigate(Destinations.ABOUT) },
            onSignOut = {
                signingOut = true
                scope.launch { session.signOut() }
                accountMenu = false
                signingOut = false
                navController.navigate(Destinations.LOG_IN) { popUpTo(0) }
            },
        )
    }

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
 * The reader's profile, when there is no code to open one with.
 *
 * `profile.code` is what `/api/v1/users/{code}` takes and the only way an app
 * can ask for its own profile. Null is a real answer — a row that never got a
 * code — so this says so and offers the screen that does work rather than
 * spinning forever or inventing a page.
 */
@Composable
private fun ProfileUnavailable(onSettings: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        BasicText(
            text = ArticleText.build(
                listOf(Inline("Your profile page isn't ready yet.")),
                pairing = BookweenFonts.Interface,
                baseWeight = FontWeight.W600,
            ),
            style = TextStyle(
                fontSize = 15.sp,
                fontWeight = FontWeight.W600,
                color = BookweenPalette.text,
            ),
        )
        MenuRow("Settings", SETTINGS_LINK_TAG, onSettings)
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

const val SETTINGS_LINK_TAG = "profile:settings"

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


/**
 * The platform's share sheet.
 *
 * `ACTION_SEND` with a chooser, which is what a reader expects on Android and
 * what the web's `navigator.share` falls back to copying a link for. The URL
 * is the one the SERVER built — a link assembled from a slug here would one
 * day disagree with the canonical one.
 */
/**
 * Opens a link outside the app.
 *
 * Used where a surface exists on the site and not yet natively — a writer's
 * Books/Portfolio/Services item, which is an outbound link by definition,
 * and a series, which has no public endpoint to build a screen from.
 */
private fun openUrl(context: android.content.Context, url: String) {
    runCatching {
        context.startActivity(
            android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url)),
        )
    }
}

private fun share(context: android.content.Context, url: String, title: String) {
    val intent = android.content.Intent(android.content.Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(android.content.Intent.EXTRA_SUBJECT, title)
        putExtra(android.content.Intent.EXTRA_TEXT, url)
    }
    runCatching {
        context.startActivity(android.content.Intent.createChooser(intent, null))
    }
}

/**
 * A screen only a signed-in reader has.
 *
 * The redirect is a LaunchedEffect rather than a call during composition,
 * which is the same shape every other gated destination here uses: navigating
 * while composing runs the graph inside a composition and Compose refuses it.
 */
@Composable
private fun SignedInOnly(
    signedIn: Any?,
    navController: NavHostController,
    route: String,
    content: @Composable () -> Unit,
) {
    if (signedIn == null) {
        LaunchedEffect(route) {
            navController.navigate(Destinations.LOG_IN) { popUpTo(route) { inclusive = true } }
        }
        return
    }
    content()
}
