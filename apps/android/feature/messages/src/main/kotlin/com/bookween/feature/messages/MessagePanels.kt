package com.bookween.feature.messages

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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.TapTarget
import com.bookween.core.model.ConversationDto
import com.bookween.core.model.MessageDeviceDto
import com.bookween.core.model.SiteTime
import com.bookween.core.network.OpenedMessage
import com.bookween.tokens.BookweenPalette
import java.time.Instant

/** The first name the sheets address someone by, as the site takes it. */
internal fun firstName(name: String): String = name.trim().substringBefore(' ').ifEmpty { name }

/**
 * A stranger's first message, before it is answered.
 *
 * One deliberate improvement on the site: the card shows the DECRYPTED text.
 * The web prints `message.text` raw, which for an encrypted first contact is a
 * screenful of base64 — the reader is asked to accept or delete a request whose
 * content they cannot read. Here it goes through the same keyring the thread
 * uses, and when it genuinely cannot be opened it says which of the two
 * reasons applies.
 */
@Composable
fun MessageRequestPanel(
    conversation: ConversationDto,
    items: List<ThreadItem>,
    modifier: Modifier = Modifier,
    busy: Boolean = false,
    error: String? = null,
    onAccept: () -> Unit = {},
    onDelete: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 28.dp)
            .testTag(MessageTags.REQUEST),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        BookweenLabel("This person is not in your connections.", 13, BookweenPalette.textMuted)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(BookweenForms.CardRadius))
                .background(BookweenPalette.card)
                .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.CardRadius))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (items.isEmpty()) {
                BookweenLabel("No message yet.", 13, BookweenPalette.textMuted)
            }
            for (item in items) {
                when (val opened = item.opened) {
                    is OpenedMessage.Text ->
                        BookweenLabel(opened.value, 13, BookweenPalette.text, lineHeight = 20)
                    is OpenedMessage.Plaintext ->
                        BookweenLabel(opened.value, 13, BookweenPalette.text, lineHeight = 20)
                    OpenedMessage.BeforeThisDevice -> BookweenLabel(
                        "Sent before this device was authorized",
                        13,
                        BookweenPalette.textMuted,
                        lineHeight = 20,
                    )
                    OpenedMessage.Unopenable -> BookweenLabel(
                        "This message can’t be opened on this device",
                        13,
                        BookweenPalette.textMuted,
                        lineHeight = 20,
                    )
                }
            }
        }

        error?.let { BookweenLabel(it, 12, BookweenPalette.error) }

        AccentButton("Accept request", onAccept, enabled = !busy, tag = MessageTags.REQUEST_ACCEPT)
        DangerOutlineButton(
            "Delete request",
            onDelete,
            enabled = !busy,
            tag = MessageTags.REQUEST_DELETE,
        )

        BookweenLabel(
            "Accepting lets ${firstName(conversation.name)} continue messaging you. Deleting " +
                "removes the request and the message — they are not told either way.",
            12,
            BookweenPalette.textMuted,
            lineHeight = 20,
        )
    }
}

/** The kebab's sheet. */
@Composable
fun ConversationActionsSheet(
    conversation: ConversationDto,
    modifier: Modifier = Modifier,
    muted: Boolean = conversation.muted,
    busy: Boolean = false,
    error: String? = null,
    confirm: ConfirmAction? = null,
    onDismiss: () -> Unit = {},
    onToggleMute: () -> Unit = {},
    onProfile: () -> Unit = {},
    onAskBlock: () -> Unit = {},
    onAskDelete: () -> Unit = {},
    onConfirm: () -> Unit = {},
    onCancelConfirm: () -> Unit = {},
) {
    BookweenBottomSheet(
        onDismiss = { if (!busy) onDismiss() },
        modifier = modifier,
        scrimLabel = "Close conversation actions",
        tag = MessageTags.ACTIONS,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            BookweenLabel("Conversation", 18, BookweenPalette.text, FontWeight.W700)

            if (confirm != null) {
                BookweenLabel(
                    when (confirm) {
                        ConfirmAction.BLOCK ->
                            "Block ${firstName(conversation.name)}? This deletes the " +
                                "conversation and stops all contact between you."
                        ConfirmAction.DELETE ->
                            "Delete this conversation? It is removed for both people."
                    },
                    13,
                    BookweenPalette.text,
                    lineHeight = 20,
                )
                DangerOutlineButton(
                    when (confirm) {
                        ConfirmAction.BLOCK -> "Block ${firstName(conversation.name)}"
                        ConfirmAction.DELETE -> "Delete conversation"
                    },
                    onConfirm,
                    enabled = !busy,
                    tag = MessageTags.ACTIONS_DELETE,
                )
                OutlineRow("Cancel", onCancelConfirm)
            } else {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(BookweenForms.CardRadius))
                        .background(BookweenPalette.card)
                        .border(
                            1.dp,
                            BookweenPalette.border,
                            RoundedCornerShape(BookweenForms.CardRadius),
                        )
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    ActionRow(
                        label = "Mute notifications",
                        value = if (muted) "On" else "Off",
                        valueColour = if (muted) BookweenPalette.accent else BookweenPalette.textMuted,
                        onClick = onToggleMute,
                        tag = MessageTags.ACTIONS_MUTE,
                    )
                    ActionRow(
                        label = "View profile",
                        // A profile row with no code behind it is drawn dim
                        // and does nothing, rather than opening a screen that
                        // would 404.
                        value = if (conversation.profileHref != null) "›" else "Unavailable",
                        valueColour = if (conversation.profileHref != null) BookweenPalette.accent
                        else BookweenPalette.textMuted,
                        enabled = conversation.profileHref != null,
                        onClick = onProfile,
                        tag = MessageTags.ACTIONS_PROFILE,
                    )
                    ActionRow(
                        label = "Block ${firstName(conversation.name)}",
                        value = "›",
                        valueColour = BookweenPalette.accent,
                        onClick = onAskBlock,
                    )
                }

                error?.let {
                    BookweenLabel(
                        it,
                        12,
                        BookweenPalette.error,
                        modifier = Modifier.testTag(MessageTags.ACTIONS_ERROR),
                    )
                }

                DangerOutlineButton("Delete conversation", onAskDelete, enabled = !busy)
            }
        }
    }
}

enum class ConfirmAction { BLOCK, DELETE }

@Composable
private fun ActionRow(
    label: String,
    value: String,
    valueColour: Color,
    onClick: () -> Unit,
    enabled: Boolean = true,
    tag: String? = null,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 40.dp)
            .clickable(enabled = enabled, onClick = onClick)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        BookweenLabel(
            label,
            13,
            BookweenPalette.text.copy(alpha = if (enabled) 1f else 0.5f),
            FontWeight.W500,
            modifier = Modifier.weight(1f),
        )
        BookweenLabel(value, 12, valueColour.copy(alpha = if (enabled) 1f else 0.5f))
    }
}

/**
 * The reader's own devices.
 *
 * This screen exists because the app is the first client that will ever make
 * the cap bite. A browser is one device forever; an install, a reinstall and a
 * clear-data are three, and the server keeps ten per person and retires the
 * least recently seen on every publish. Retiring one makes the messages
 * already sealed to it unreadable there — so a reader is shown the list, told
 * what removing one costs, and left to decide.
 */
@Composable
fun DevicesScreen(
    devices: List<MessageDeviceDto>,
    thisDeviceId: String?,
    modifier: Modifier = Modifier,
    now: Instant = Instant.now(),
    busyId: String? = null,
    error: String? = null,
    onBack: () -> Unit = {},
    onRevoke: (MessageDeviceDto) -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(MessageTags.DEVICES),
    ) {
        MessageHeader("Your devices", "Go back", onBack)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 16.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            BookweenLabel(
                "Authorizing a device opens a window from that moment on. It can read messages " +
                    "sent after it was added and never the ones before — that is what keeps a " +
                    "device someone takes tomorrow from reading everything you have ever said.",
                13,
                BookweenPalette.textMuted,
                lineHeight = 20,
            )
            BookweenLabel(
                "Bookween keeps ten devices. Adding an eleventh retires the one you have used " +
                    "least recently, and messages already sent to it stop opening there.",
                13,
                BookweenPalette.textMuted,
                lineHeight = 20,
            )
            error?.let { BookweenLabel(it, 12, BookweenPalette.error) }

            for (device in devices) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(BookweenForms.CardRadius))
                        .background(BookweenPalette.card)
                        .border(
                            1.dp,
                            BookweenPalette.border,
                            RoundedCornerShape(BookweenForms.CardRadius),
                        )
                        .padding(14.dp)
                        .testTag(MessageTags.device(device.deviceId)),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        BookweenLabel(
                            // Never invented. A made-up name here is worse
                            // than none, because the reader would use it to
                            // decide what to remove.
                            device.label ?: "Unnamed device",
                            14,
                            BookweenPalette.text,
                            FontWeight.W600,
                            modifier = Modifier.weight(1f),
                        )
                        if (device.deviceId == thisDeviceId) {
                            BookweenLabel("This device", 11, BookweenPalette.accent, FontWeight.W600)
                        }
                    }
                    BookweenLabel(
                        "Added ${SiteTime.relative(SiteTime.parse(device.addedAt), now)} · " +
                            "last used ${SiteTime.relative(SiteTime.parse(device.lastSeenAt), now)}",
                        12,
                        BookweenPalette.textMuted,
                    )
                    if (device.deviceId != thisDeviceId) {
                        DangerOutlineButton(
                            "Remove device",
                            { onRevoke(device) },
                            enabled = busyId == null,
                        )
                    }
                }
            }
        }
    }
}

@Composable
internal fun MessageHeader(title: String, backLabel: String, onBack: () -> Unit) {
    Column(modifier = Modifier.fillMaxWidth().background(BookweenPalette.chrome)) {
        Row(
            modifier = Modifier
                .statusBarsPadding()
                .fillMaxWidth()
                .height(52.dp)
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TapTarget(onBack) {
                BookweenLabel(
                    "←",
                    18,
                    BookweenPalette.text,
                    FontWeight.W600,
                    modifier = Modifier.semantics { contentDescription = backLabel },
                )
            }
            BookweenLabel(title, 17, BookweenPalette.text, FontWeight.W700)
        }
    }
}

@Composable
internal fun AccentButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    tag: String? = null,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .background(BookweenPalette.accent.copy(alpha = if (enabled) 1f else 0.6f))
            .clickable(enabled = enabled, onClick = onClick)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        contentAlignment = Alignment.Center,
    ) { BookweenLabel(label, 14, BookweenPalette.accentContrast, FontWeight.W600) }
}

@Composable
internal fun DangerOutlineButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    tag: String? = null,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .background(BookweenPalette.error.copy(alpha = 0.15f))
            .border(1.dp, BookweenPalette.error, RoundedCornerShape(BookweenForms.CardRadius))
            .clickable(enabled = enabled, onClick = onClick)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            label,
            14,
            BookweenPalette.error.copy(alpha = if (enabled) 1f else 0.6f),
            FontWeight.W600,
        )
    }
}

@Composable
private fun OutlineRow(label: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.CardRadius))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { BookweenLabel(label, 14, BookweenPalette.text, FontWeight.W600) }
}
