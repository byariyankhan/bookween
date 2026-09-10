package com.bookween.feature.messages

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.bookween.core.model.ChatMessageDto
import com.bookween.core.model.ConversationDto
import com.bookween.core.model.ConversationKeysDto
import com.bookween.core.model.MessageDeviceDto
import com.bookween.core.model.MessageIdentity
import com.bookween.core.network.ConversationKeyring
import com.bookween.core.network.ConversationsResult
import com.bookween.core.network.DevicesResult
import com.bookween.core.network.MessageSource
import com.bookween.core.network.OpenedMessage
import com.bookween.core.network.PeerDevicesResult
import com.bookween.core.network.SendResult
import com.bookween.core.network.ThreadResult
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * How often a thread asks for what arrived.
 *
 * The site has Server-Sent Events over Redis pub/sub with the poll as its
 * fallback. This app has the poll, and says so rather than pretending to be
 * live: SSE through OkHttp is a real piece of work and a four-second tick is
 * the site's own fallback behaviour, already proven correct against the same
 * endpoint. It runs only while the thread is actually in front of someone.
 */
private const val THREAD_POLL_MILLIS = 4_000L

/** The Chats list. */
@Composable
fun ChatsRoute(
    source: MessageSource,
    identity: MessageIdentity?,
    modifier: Modifier = Modifier,
    bottomInset: Dp = 0.dp,
    onOpen: (ConversationDto) -> Unit = {},
    onNewChat: () -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    var conversations by remember { mutableStateOf(emptyList<ConversationDto>()) }
    var loading by remember { mutableStateOf(true) }
    var previews by remember { mutableStateOf(emptyMap<String, String>()) }
    var tab by remember { mutableStateOf(ChatsTab.ALL) }
    var query by remember { mutableStateOf("") }

    LaunchedEffect(identity?.deviceId) {
        // Announce this device before asking for anything: a key the server
        // never received cannot be written to, and this is also what refreshes
        // `lastSeenAt` so an active phone is never the one the ten-device cap
        // retires.
        identity?.let { source.publishKey(it.deviceId, it.publicKeyJwk, DEVICE_LABEL) }

        when (val result = source.conversations(identity?.deviceId)) {
            is ConversationsResult.Found -> conversations = result.conversations
            ConversationsResult.NotAuthenticated -> onSignedOut()
            ConversationsResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
        // The list has answered, whatever it said. The previews below are a
        // second round trip and the rows are already worth showing without
        // them — waiting for those too would hold the skeleton on a screen
        // that is ready.
        loading = false

        // The previews, decrypted here because the server could not write
        // them. One call for every conversation, then one open each.
        val me = identity ?: return@LaunchedEffect
        val devices = (source.allConversationDevices() as? PeerDevicesResult.Found)?.byConversation
            ?: return@LaunchedEffect
        previews = conversations.mapNotNull { conversation ->
            val ring = previewKeyring(me, devices[conversation.id].orEmpty())
            when (val opened = ring.openPreview(conversation)) {
                is OpenedMessage.Text -> conversation.id to opened.value
                is OpenedMessage.Plaintext -> conversation.id to opened.value
                // A preview this device was never addressed keeps the site's
                // italic "Encrypted message" placeholder rather than being
                // dressed as an error on a list.
                else -> null
            }
        }.toMap()
    }

    ChatsScreen(
        conversations = conversations,
        bottomInset = bottomInset,
        loading = loading,
        modifier = modifier,
        tab = tab,
        query = query,
        previews = previews,
        onTab = { tab = it },
        onQuery = { query = it },
        onOpen = onOpen,
        onNewChat = onNewChat,
    )
}

/**
 * The keyring a PREVIEW is opened with.
 *
 * `/api/messages/keys/peers` returns every device of both participants, this
 * reader's own included. Our own device is filtered out of the peer list on
 * purpose: it is the peer list that answers a pre-0075 lookup, and leaving
 * ourselves in it is exactly how the browser came to derive against its own
 * key and read nothing.
 */
private fun previewKeyring(
    identity: MessageIdentity,
    devices: List<com.bookween.core.model.DeviceKey>,
) = ConversationKeyring(
    identity = identity,
    keys = ConversationKeysDto(
        peerUserId = "",
        peerDevices = devices.filterNot { it.deviceId == identity.deviceId },
        ownOtherDevices = emptyList(),
    ),
)

/**
 * One conversation.
 *
 * Three loops run here and each has a reason: the key re-check (the device set
 * changes when either person adds a phone), the message poll (what arrived),
 * and the read mark (only while the thread is actually in front of someone —
 * a "Seen" that lights up for a backgrounded app is a false statement to the
 * sender).
 */
@Composable
fun ThreadRoute(
    conversationId: String,
    source: MessageSource,
    identity: MessageIdentity?,
    modifier: Modifier = Modifier,
    conversation: ConversationDto? = null,
    onBack: () -> Unit = {},
    onProfile: (String) -> Unit = {},
    onSignedOut: () -> Unit = {},
    onGone: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var summary by remember(conversationId) { mutableStateOf(conversation) }
    var messages by remember(conversationId) { mutableStateOf(emptyList<ChatMessageDto>()) }
    var encryption by remember(conversationId) {
        mutableStateOf<EncryptionState>(EncryptionState.Loading)
    }
    var draft by remember(conversationId) { mutableStateOf("") }
    var sending by remember(conversationId) { mutableStateOf(false) }
    var hasEarlier by remember(conversationId) { mutableStateOf(false) }
    var loadingEarlier by remember(conversationId) { mutableStateOf(false) }
    var otherLastReadAt by remember(conversationId) { mutableStateOf<String?>(null) }
    var error by remember(conversationId) { mutableStateOf<String?>(null) }
    var actionsOpen by remember(conversationId) { mutableStateOf(false) }
    var confirm by remember(conversationId) { mutableStateOf<ConfirmAction?>(null) }
    var actionBusy by remember(conversationId) { mutableStateOf(false) }
    var actionError by remember(conversationId) { mutableStateOf<String?>(null) }
    var muted by remember(conversationId) { mutableStateOf(conversation?.muted ?: false) }
    var requestBusy by remember(conversationId) { mutableStateOf(false) }

    // The summary, when this screen was reached without one — a deep link, or
    // a notification. There is no per-conversation summary endpoint, so the
    // inbox is asked and the row picked out; that is the honest cost of a gap
    // the server has, and it is one request rather than a fabricated header.
    LaunchedEffect(conversationId, summary == null) {
        if (summary != null) return@LaunchedEffect
        (source.conversations(identity?.deviceId) as? ConversationsResult.Found)?.let { result ->
            summary = result.conversations.firstOrNull { it.id == conversationId }
            muted = summary?.muted ?: false
        }
    }

    // The keys, re-checked on the site's own cadence.
    val lifecycleOwner = LocalLifecycleOwner.current
    LaunchedEffect(conversationId, identity?.deviceId) {
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            var built: String? = null
            while (true) {
                val next = resolveEncryption(source, identity, conversationId)
                // Only replace the keyring when the SET has changed, so `seal`
                // and the opened messages are not rebuilt every minute — and
                // so they ARE rebuilt when a device appears.
                val fingerprint = next.keyring?.fingerprint
                if (next !is EncryptionState.Ready || fingerprint != built) {
                    encryption = next
                    built = fingerprint
                }
                if (next is EncryptionState.NotFound) {
                    onGone()
                    return@repeatOnLifecycle
                }
                delay(
                    if (next is EncryptionState.Ready) KEY_RECHECK_READY_MILLIS
                    else KEY_RECHECK_WAITING_MILLIS,
                )
            }
        }
    }

    // What arrived. Only while the thread is on screen.
    LaunchedEffect(conversationId, identity?.deviceId) {
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            var opened = false
            while (true) {
                val after = messages.lastOrNull()?.id?.takeIf { opened }
                when (val page = source.thread(conversationId, identity?.deviceId, after = after)) {
                    is ThreadResult.Found -> {
                        messages = if (after == null) {
                            hasEarlier = page.page.hasEarlier
                            page.page.messages
                        } else {
                            messages + page.page.messages.filterNot { new ->
                                messages.any { it.id == new.id }
                            }
                        }
                        otherLastReadAt = page.page.otherLastReadAt ?: otherLastReadAt
                        if (!opened) {
                            opened = true
                            // Marked on open and when a message arrives into an
                            // open thread — and only then. The lifecycle gate
                            // above is what keeps "Seen" honest.
                            source.markRead(conversationId)
                        } else if (page.page.messages.any { !it.isMine }) {
                            source.markRead(conversationId)
                        }
                    }
                    ThreadResult.NotAuthenticated -> {
                        onSignedOut()
                        return@repeatOnLifecycle
                    }
                    ThreadResult.NotFound -> {
                        onGone()
                        return@repeatOnLifecycle
                    }
                    else -> Unit
                }
                delay(THREAD_POLL_MILLIS)
            }
        }
    }

    val ring = encryption.keyring
    val items = remember(messages, ring) {
        messages.map { ThreadItem(it, ring?.open(it) ?: OpenedMessage.BeforeThisDevice) }
    }
    val loaded = summary ?: return

    if (loaded.isRequest) {
        MessageRequestPanel(
            conversation = loaded,
            items = items,
            modifier = modifier,
            busy = requestBusy,
            error = error,
            onAccept = {
                requestBusy = true
                scope.launch {
                    if (source.respondToRequest(conversationId, accept = true)) {
                        summary = loaded.copy(isRequest = false)
                    } else {
                        error = "Couldn't accept that — try again."
                    }
                    requestBusy = false
                }
            },
            onDelete = {
                requestBusy = true
                scope.launch {
                    if (source.respondToRequest(conversationId, accept = false)) onBack()
                    else error = "Couldn't delete that — try again."
                    requestBusy = false
                }
            },
        )
        return
    }

    ThreadScreen(
        conversation = loaded,
        items = items,
        encryption = encryption,
        modifier = modifier,
        draft = draft,
        sending = sending,
        hasEarlier = hasEarlier,
        loadingEarlier = loadingEarlier,
        otherLastReadAt = otherLastReadAt,
        error = error,
        onBack = onBack,
        onActions = { actionsOpen = true },
        // The header's own route to the person. Same href the kebab's row
        // reads, so the two cannot disagree about whether there is one.
        onProfile = { loaded.profileHref?.substringAfterLast('/')?.let(onProfile) },
        onDraft = { draft = it; error = null },
        onLoadEarlier = {
            val oldest = messages.firstOrNull()?.id ?: return@ThreadScreen
            loadingEarlier = true
            scope.launch {
                (source.thread(conversationId, identity?.deviceId, before = oldest) as? ThreadResult.Found)
                    ?.let { page ->
                        messages = page.page.messages + messages
                        hasEarlier = page.page.hasEarlier
                    }
                loadingEarlier = false
            }
        },
        onSend = {
            // The decision lives in `prepareOutgoing`, whose return type has
            // no plaintext case at all — so there is no branch here that could
            // fall back to sending in the clear, and none that could be added
            // by accident.
            val outgoing = prepareOutgoing(encryption, draft)
            if (outgoing is Outgoing.CouldNotEncrypt) {
                error = "Couldn't encrypt that message, so it was not sent."
                return@ThreadScreen
            }
            if (outgoing !is Outgoing.Encrypted) return@ThreadScreen
            sending = true
            error = null
            scope.launch {
                when (
                    val result =
                        source.send(conversationId, identity?.deviceId, sealed = outgoing.sealed)
                ) {
                    is SendResult.Sent -> {
                        messages = messages + result.message
                        draft = ""
                    }
                    is SendResult.Refused -> error = result.message
                    is SendResult.RateLimited -> error =
                        "Too many messages just now — wait a moment."
                    is SendResult.Offline -> error = "You appear to be offline. Nothing was sent."
                    SendResult.NotAuthenticated -> onSignedOut()
                    is SendResult.Failed -> error = "Couldn't send that message."
                }
                sending = false
            }
        },
    )

    if (actionsOpen) {
        ConversationActionsSheet(
            conversation = loaded,
            muted = muted,
            busy = actionBusy,
            error = actionError,
            confirm = confirm,
            onDismiss = { actionsOpen = false; confirm = null; actionError = null },
            onToggleMute = {
                val wanted = !muted
                actionBusy = true
                scope.launch {
                    if (source.setMuted(conversationId, wanted)) muted = wanted
                    else actionError = "Couldn't change that — try again."
                    actionBusy = false
                }
            },
            onProfile = {
                loaded.profileHref?.substringAfterLast('/')?.let {
                    actionsOpen = false
                    onProfile(it)
                }
            },
            onAskBlock = { confirm = ConfirmAction.BLOCK },
            onAskDelete = { confirm = ConfirmAction.DELETE },
            onCancelConfirm = { confirm = null },
            onConfirm = {
                val action = confirm ?: return@ConversationActionsSheet
                actionBusy = true
                actionError = null
                scope.launch {
                    val ok = when (action) {
                        ConfirmAction.BLOCK -> source.block(loaded.otherUserId)
                        ConfirmAction.DELETE -> source.deleteConversation(conversationId)
                    }
                    if (ok) {
                        actionsOpen = false
                        onBack()
                    } else {
                        actionError = when (action) {
                            ConfirmAction.BLOCK -> "Couldn't block them — try again."
                            ConfirmAction.DELETE -> "Couldn't delete it — try again."
                        }
                    }
                    actionBusy = false
                }
            },
        )
    }
}

/** The reader's own devices. */
@Composable
fun DevicesRoute(
    source: MessageSource,
    identity: MessageIdentity?,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var devices by remember { mutableStateOf(emptyList<MessageDeviceDto>()) }
    var busyId by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        when (val result = source.devices()) {
            is DevicesResult.Found -> devices = result.devices
            DevicesResult.NotAuthenticated -> onSignedOut()
            is DevicesResult.Offline -> error = "Couldn't reach your devices — you appear to be offline."
            is DevicesResult.Failed -> error = "Couldn't load your devices."
        }
    }

    DevicesScreen(
        devices = devices,
        thisDeviceId = identity?.deviceId,
        modifier = modifier,
        busyId = busyId,
        error = error,
        onBack = onBack,
        onRevoke = { device ->
            busyId = device.deviceId
            error = null
            scope.launch {
                if (source.revokeDevice(device.deviceId)) {
                    devices = devices.filterNot { it.deviceId == device.deviceId }
                } else {
                    error = "Couldn't remove that device — try again."
                }
                busyId = null
            }
        },
    )
}

/**
 * The name this device publishes for itself.
 *
 * Deliberately coarse and never a fingerprint, the same stance the browser
 * takes: enough to tell two devices apart on a list of three, and nothing
 * more precise than that.
 */
private val DEVICE_LABEL: String =
    listOfNotNull(android.os.Build.MANUFACTURER?.replaceFirstChar { it.uppercase() }, "Android")
        .joinToString(" ")
        .take(60)
