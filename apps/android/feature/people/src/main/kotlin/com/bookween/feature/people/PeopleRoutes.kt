package com.bookween.feature.people

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.FollowedWriterDto
import com.bookween.core.network.FollowingResult
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.ProfileReadResult
import com.bookween.core.network.PublicProfileDto
import com.bookween.core.network.WritersResult
import kotlinx.coroutines.launch

/**
 * The Following tab.
 *
 * Two reads, and they are separate because their failures are: the strip can
 * be empty while the feed is not (a writer who has published nothing since you
 * followed them), and the feed can be empty while the strip is not. Folding
 * them into one call would make either case look like the other.
 *
 * 401 and 403 are told apart, which is the contract's own insistence: a 401
 * means the session row is gone and the reader signs in again; a 403 means the
 * session is fine and the EMAIL is not, and sending that reader to sign-in
 * would loop them past the one screen that can help.
 */
@Composable
fun FollowingRoute(
    source: PeopleSource,
    modifier: Modifier = Modifier,
    onWriter: (code: String) -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onFindWriters: () -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    var writers by remember { mutableStateOf(emptyList<FollowedWriterDto>()) }
    var posts by remember { mutableStateOf(emptyList<PostPreviewDto>()) }

    LaunchedEffect(Unit) {
        when (val result = source.followedWriters()) {
            is WritersResult.Found -> writers = result.writers
            WritersResult.NotAuthenticated -> onSignedOut()
            WritersResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
        when (val result = source.followingFeed()) {
            is FollowingResult.Found -> posts = result.posts
            FollowingResult.NotAuthenticated -> onSignedOut()
            FollowingResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
    }

    FollowingScreen(
        writers = writers,
        posts = posts,
        modifier = modifier,
        // A writer with no profile code has nowhere to go, so tapping does
        // nothing rather than opening a screen that would 404.
        onWriter = { writer -> writer.code?.let(onWriter) },
        onOpen = onOpen,
        onFindWriters = onFindWriters,
    )
}

/**
 * One profile, by the code its `profileHref` carried.
 *
 * The same screen draws a stranger, a friend and the reader themselves — which
 * is what the site does too. What differs is the row of buttons, and every one
 * of them is decided by the SERVER's answer rather than by a guess: the follow
 * state, the friendship state and whether this is your own profile all arrive
 * in the payload.
 */
@Composable
fun ProfileRoute(
    code: String,
    source: PeopleSource,
    modifier: Modifier = Modifier,
    profiles: com.bookween.core.network.ProfileSource? = null,
    /** The reader's own code, so the screen knows when it is looking at itself. */
    myCode: String? = null,
    onBack: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onEdit: () -> Unit = {},
    onMessage: (userId: String) -> Unit = {},
    onPickAvatar: () -> Unit = {},
    /**
     * Whether anyone is signed in.
     *
     * A public profile opens without a session — the site works that way and
     * so does this — but the three actions on it do not. Without this, Follow
     * and Add friend took a visitor's tap, got a 401 and showed "Couldn't
     * change that — try again", which is not what went wrong; Message did
     * nothing at all, because `startConversation` answers null with no
     * session. The site sends them to log in instead, and now so does this.
     */
    signedIn: Boolean = true,
    onSignIn: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var profile by remember(code) { mutableStateOf<PublicProfileDto?>(null) }
    var missing by remember(code) { mutableStateOf(false) }
    var following by remember(code) { mutableStateOf(false) }
    var friendStatus by remember(code) { mutableStateOf("none") }
    var busy by remember(code) { mutableStateOf(false) }
    var error by remember(code) { mutableStateOf<String?>(null) }

    LaunchedEffect(code) {
        when (val result = source.profile(code)) {
            is ProfileReadResult.Found -> {
                profile = result.profile
                following = result.profile.isFollowing
                friendStatus = result.profile.friendStatus
            }
            ProfileReadResult.NotFound -> missing = true
            else -> Unit
        }
    }

    val loaded = profile
    when {
        missing -> ProfileMissingScreen(modifier, onBack)
        loaded == null -> Unit
        else -> ProfileScreen(
            profile = loaded,
            modifier = modifier,
            following = following,
            friendStatus = friendStatus,
            isSelf = myCode != null && myCode == loaded.code,
            busy = busy,
            error = error,
            onBack = onBack,
            onOpen = onOpen,
            onEdit = onEdit,
            onChangeAvatar = onPickAvatar,
            onMessage = { if (!signedIn) onSignIn() else onMessage(loaded.id) },
            onFollow = {
                if (!signedIn) return@ProfileScreen onSignIn()
                val wanted = !following
                busy = true
                scope.launch {
                    // Pessimistic: the label moves on a 2xx and not before.
                    if (source.setFollowing(loaded.id, wanted)) following = wanted
                    else error = "Couldn't change that — try again."
                    busy = false
                }
            },
            onFriend = {
                if (!signedIn) return@ProfileScreen onSignIn()
                busy = true
                error = null
                scope.launch {
                    // One verb for four states, because the server has one:
                    // POST creates a request OR accepts the one pointing at
                    // you, and DELETE cancels, declines and unfriends alike.
                    // The reply says where you ended up, so nothing is guessed.
                    val next = when (friendStatus) {
                        "none" -> source.requestFriend(loaded.id)
                        else -> source.removeFriend(loaded.id)
                    }
                    if (next != null) friendStatus = next
                    else error = "Couldn't change that — try again."
                    busy = false
                }
            },
        )
    }
}
