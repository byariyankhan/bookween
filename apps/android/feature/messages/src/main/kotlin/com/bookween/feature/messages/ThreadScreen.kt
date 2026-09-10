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
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldBox
import com.bookween.core.design.TapTarget
import com.bookween.core.model.ChatMessageDto
import com.bookween.core.model.ConversationDto
import com.bookween.core.model.Inline
import com.bookween.core.model.Mark
import com.bookween.core.model.SiteTime
import com.bookween.core.network.OpenedMessage
import androidx.compose.material3.Icon
import androidx.compose.ui.res.painterResource
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.WriterBadge
import com.bookween.tokens.BookweenPalette
import java.time.Instant

/** One message, and what this device could make of it. */
data class ThreadItem(val message: ChatMessageDto, val opened: OpenedMessage)

/**
 * One conversation.
 *
 * The composer is enabled by [EncryptionState.canSend] and by nothing else.
 * That is the rule the whole screen is arranged around: there is no state in
 * which this app sends a message in the clear, so a thread that cannot encrypt
 * says so where the composer was rather than quietly becoming a plaintext
 * channel.
 */
@Composable
fun ThreadScreen(
    conversation: ConversationDto,
    items: List<ThreadItem>,
    encryption: EncryptionState,
    modifier: Modifier = Modifier,
    now: Instant = Instant.now(),
    draft: String = "",
    sending: Boolean = false,
    hasEarlier: Boolean = false,
    loadingEarlier: Boolean = false,
    otherLastReadAt: String? = null,
    error: String? = null,
    onBack: () -> Unit = {},
    onActions: () -> Unit = {},
    /** The header's own way to the person, beside the kebab's row. */
    onProfile: () -> Unit = {},
    onDraft: (String) -> Unit = {},
    onSend: () -> Unit = {},
    onLoadEarlier: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            // The keyboard inset belongs to the WHOLE screen, once, and this
            // is the once.
            //
            // It used to sit on the composer alone, which made the composer's
            // own box a keyboard taller: its content stayed put, the message
            // list above it shrank by that much, and the padding underneath —
            // painted in the composer's own chrome colour — read as a huge
            // empty panel between the field and the keyboard. Exactly what a
            // reader saw the moment they tapped Type a message.
            //
            // `union`, not `imePadding().navigationBarsPadding()`: the two
            // insets overlap, so chaining them adds the gesture bar's height
            // again on top of a keyboard that already covers it. A union
            // takes the larger, which is the keyboard while it is open and
            // the gesture bar when it is not.
            .windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars))
            .testTag(MessageTags.THREAD),
    ) {
        ThreadHeader(conversation, onBack, onActions, onProfile)

        val listState = rememberLazyListState()
        LaunchedEffect(items.size) {
            if (items.isNotEmpty()) listState.animateScrollToItem(items.lastIndex + HEADER_ITEMS)
        }

        LazyColumn(
            state = listState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(
                horizontal = 12.dp,
                vertical = 12.dp,
            ),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item {
                encryption.line()?.let { line ->
                    BookweenLabel(
                        line,
                        11,
                        BookweenPalette.textMuted,
                        lineHeight = 16,
                        align = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth().testTag(MessageTags.THREAD_STATUS),
                    )
                }
            }

            item {
                if (hasEarlier) {
                    Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(percent = 50))
                                .background(BookweenPalette.surface)
                                .clickable(enabled = !loadingEarlier, onClick = onLoadEarlier)
                                .padding(horizontal = 14.dp, vertical = 6.dp)
                                .testTag(MessageTags.THREAD_EARLIER),
                        ) {
                            BookweenLabel(
                                if (loadingEarlier) "Loading…" else "Load earlier messages",
                                12,
                                BookweenPalette.textSecondary,
                                FontWeight.W500,
                            )
                        }
                    }
                }
            }

            item {
                // The forward-only notice. It is not an error state and must
                // not be dressed as one — no red, no warning icon, no
                // "failed". This is the product protecting the reader, said in
                // the founder's own words.
                if (items.any { it.opened is OpenedMessage.BeforeThisDevice }) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth(0.85f)
                            .clip(RoundedCornerShape(BookweenForms.CardRadius))
                            .background(BookweenPalette.surface)
                            .border(
                                1.dp,
                                BookweenPalette.border,
                                RoundedCornerShape(BookweenForms.CardRadius),
                            )
                            .padding(horizontal = 16.dp, vertical = 12.dp)
                            .testTag(MessageTags.THREAD_NOTICE),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        BookweenLabel(
                            "Bookween is built to protect your privacy.",
                            13,
                            BookweenPalette.text,
                            FontWeight.W500,
                        )
                        BookweenLabel(
                            "For security, this device can only access messages sent after it " +
                                "was authorized. Earlier messages remain unavailable on this " +
                                "device.",
                            12,
                            BookweenPalette.textSecondary,
                            lineHeight = 18,
                        )
                    }
                }
            }

            if (items.isEmpty()) {
                item {
                    BookweenLabel(
                        "No messages yet — say something.",
                        13,
                        BookweenPalette.textMuted,
                        align = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth().padding(vertical = 32.dp),
                    )
                }
            }

            itemsIndexed(items) { index, item ->
                val at = SiteTime.parse(item.message.createdAt)
                val previous = items.getOrNull(index - 1)?.let { SiteTime.parse(it.message.createdAt) }
                if (index == 0 || !SiteTime.sameDay(previous, at)) {
                    BookweenLabel(
                        SiteTime.dayLabel(at, now),
                        11,
                        BookweenPalette.textMuted,
                        FontWeight.W500,
                        align = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                    )
                }
                Bubble(
                    item = item,
                    seen = item.message.isMine &&
                        index == items.lastIndex &&
                        isSeen(at, otherLastReadAt),
                    now = now,
                )
            }
        }

        error?.let {
            BookweenLabel(
                it,
                12,
                BookweenPalette.error,
                modifier = Modifier
                    .fillMaxWidth()
                    .background(BookweenPalette.error.copy(alpha = 0.12f))
                    .padding(horizontal = 16.dp, vertical = 8.dp),
            )
        }

        Composer(
            draft = draft,
            encryption = encryption,
            sending = sending,
            onDraft = onDraft,
            onSend = onSend,
        )
    }
}

private const val HEADER_ITEMS = 3

private fun isSeen(sentAt: Instant?, otherLastReadAt: String?): Boolean {
    val read = SiteTime.parse(otherLastReadAt) ?: return false
    val sent = sentAt ?: return false
    return !read.isBefore(sent)
}

@Composable
private fun ThreadHeader(
    conversation: ConversationDto,
    onBack: () -> Unit,
    onActions: () -> Unit,
    onProfile: () -> Unit,
) {
    Column(modifier = Modifier.fillMaxWidth().background(BookweenPalette.chrome)) {
        Row(
            modifier = Modifier
                .statusBarsPadding()
                .fillMaxWidth()
                .height(60.dp)
                .padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TapTarget(onBack, tag = MessageTags.THREAD_BACK) {
                BookweenLabel(
                    "←",
                    18,
                    BookweenPalette.text,
                    FontWeight.W600,
                    modifier = Modifier.semantics { contentDescription = "Back to chats" },
                )
            }
            // Tapping the person opens the person. The site keeps "View
            // profile" in the kebab and this app kept only that, so the
            // gesture every messenger has — press the name at the top —
            // reached nothing, which is what the founder found on
            // 2026-09-10. The kebab row stays: this is a second way in, not a
            // replacement, and it is dead when there is no profile to open.
            val toProfile = onProfile.takeIf { conversation.profileHref != null }
            Row(
                modifier = Modifier
                    .weight(1f)
                    .then(
                        if (toProfile != null) {
                            Modifier
                                .clickable(onClick = toProfile)
                                .semantics {
                                    contentDescription = "Open ${conversation.name}'s profile"
                                }
                                .testTag(MessageTags.THREAD_PROFILE)
                        } else {
                            Modifier
                        },
                    ),
                verticalAlignment = Alignment.CenterVertically,
            ) {
            Avatar(conversation, size = 36.dp)
            Column(modifier = Modifier.weight(1f).padding(start = 10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    BookweenLabel(
                        conversation.name,
                        16,
                        BookweenPalette.text,
                        FontWeight.W600,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    // The shared badge, not a green circle. Two more of these
                    // dots were here — the chats list and this header — drawn
                    // the right colour and the right size with no icon in
                    // them, so a verified writer's badge said nothing about
                    // what they were verified as.
                    WriterBadge(
                        conversation.badgeSlug,
                        size = 14.dp,
                        modifier = Modifier.padding(start = 4.dp),
                    )
                }
                BookweenLabel(
                    if (conversation.online) "Active now" else "Offline",
                    11,
                    if (conversation.online) BookweenPalette.online else BookweenPalette.textMuted,
                )
            }
            }
            // No kebab on a request: there is nothing to mute or delete until
            // the conversation exists for this reader.
            if (!conversation.isRequest) {
                TapTarget(onActions, size = 40.dp, tag = MessageTags.THREAD_KEBAB) {
                    BookweenLabel(
                        "⋮",
                        18,
                        BookweenPalette.text,
                        FontWeight.W700,
                        modifier = Modifier.semantics { contentDescription = "Conversation actions" },
                    )
                }
            }
        }
    }
}

/**
 * One bubble, in one of four states.
 *
 * The two failures are DIFFERENT sentences, and that is the point: "sent
 * before this device was authorized" is the forward-only rule working, and
 * "this message can't be opened on this device" is a device that lost its own
 * key. Conflating them tells a reader their history is gone when it is not.
 */
@Composable
private fun Bubble(item: ThreadItem, seen: Boolean, now: Instant) {
    val mine = item.message.isMine
    Row(
        modifier = Modifier.fillMaxWidth().testTag(MessageTags.bubble(item.message.id)),
        horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start,
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 300.dp)
                .clip(
                    RoundedCornerShape(
                        topStart = 14.dp,
                        topEnd = 14.dp,
                        bottomStart = if (mine) 14.dp else 4.dp,
                        bottomEnd = if (mine) 4.dp else 14.dp,
                    ),
                )
                .background(if (mine) BookweenPalette.accent else BookweenPalette.surface)
                .padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalAlignment = if (mine) Alignment.End else Alignment.Start,
        ) {
            when (val opened = item.opened) {
                is OpenedMessage.Text -> Body(opened.value, mine)
                is OpenedMessage.Plaintext -> Body(opened.value, mine)
                OpenedMessage.BeforeThisDevice ->
                    Muted("Sent before this device was authorized", mine)
                OpenedMessage.Unopenable ->
                    // The site's own apostrophe: U+2019, not an ASCII quote.
                    Muted("This message can’t be opened on this device", mine)
            }
            BookweenLabel(
                SiteTime.clock(SiteTime.parse(item.message.createdAt)) + if (seen) " · Seen" else "",
                10,
                if (mine) BookweenPalette.accentContrast.copy(alpha = 0.75f)
                else BookweenPalette.textFaint,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }
}

@Composable
private fun Body(text: String, mine: Boolean) {
    BookweenLabel(
        text,
        15,
        if (mine) BookweenPalette.accentContrast else BookweenPalette.body,
        lineHeight = 21,
    )
}

@Composable
private fun Muted(text: String, mine: Boolean) {
    BasicText(
        text = ArticleText.build(
            listOf(Inline(text, marks = setOf(Mark.ITALIC))),
            pairing = BookweenFonts.Interface,
        ),
        style = TextStyle(
            fontSize = 13.sp,
            lineHeight = 19.sp,
            fontStyle = FontStyle.Italic,
            color = if (mine) BookweenPalette.accentContrast.copy(alpha = 0.8f)
            else BookweenPalette.textMuted,
        ),
    )
}

/**
 * The composer, and the one rule the whole screen exists to keep.
 *
 * [EncryptionState.canSend] is the ONLY thing that enables it. There is no
 * branch here that falls back to plaintext, and there is deliberately no way
 * to write one: the send callback has no plaintext path to take.
 */
@Composable
private fun Composer(
    draft: String,
    encryption: EncryptionState,
    sending: Boolean,
    onDraft: (String) -> Unit,
    onSend: () -> Unit,
) {
    if (!encryption.canSend) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(BookweenPalette.chrome)
                .padding(horizontal = 16.dp, vertical = 14.dp)
                .testTag(MessageTags.COMPOSER_BLOCKED),
        ) {
            BookweenLabel(
                when (encryption) {
                    EncryptionState.Loading -> "Setting up encryption…"
                    EncryptionState.Waiting ->
                        "You can write to them once they open Bookween."
                    EncryptionState.NoKeyOnThisDevice ->
                        "This device can't set up encryption, so it can't send messages."
                    EncryptionState.NotFound -> "This conversation is no longer available."
                    is EncryptionState.Unreachable ->
                        "Can't reach the encryption keys — nothing is sent until they arrive."
                    is EncryptionState.Ready -> ""
                },
                13,
                BookweenPalette.textMuted,
                lineHeight = 19,
                align = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
        }
        return
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(BookweenPalette.chrome)
            .padding(horizontal = 12.dp, vertical = 8.dp)
            .testTag(MessageTags.COMPOSER),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(modifier = Modifier.weight(1f)) {
            FieldBox(
                value = draft,
                onValueChange = onDraft,
                placeholder = "Type a message...",
                tag = MessageTags.COMPOSER + ":field",
            )
        }
        val live = draft.isNotBlank() && !sending
        Box(
            modifier = Modifier
                .padding(start = 8.dp)
                // 44dp of TARGET around the site's own 32dp circle: the
                // button a finger hits is Android's minimum, the button an
                // eye sees is the web's. That is the whole of what "native
                // mechanics" is allowed to change here.
                .size(44.dp)
                .clickable(enabled = live, onClick = onSend)
                .semantics { contentDescription = "Send message" }
                .testTag(MessageTags.COMPOSER_SEND),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    // disabled:opacity-40, the site's own disabled state.
                    .background(BookweenPalette.accent.copy(alpha = if (live) 1f else 0.4f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    painter = painterResource(BookweenIcons.send),
                    contentDescription = null,
                    tint = BookweenPalette.accentContrast,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

private fun androidx.compose.foundation.lazy.LazyListScope.itemsIndexed(
    items: List<ThreadItem>,
    content: @Composable (Int, ThreadItem) -> Unit,
) = items(items.size, key = { items[it].message.id }) { index -> content(index, items[index]) }
