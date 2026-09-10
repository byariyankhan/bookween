package com.bookween.feature.messages

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.Bone
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldBox
import com.bookween.core.design.TapTarget
import com.bookween.core.model.ConversationDto
import com.bookween.core.model.Inline
import com.bookween.core.model.Mark
import com.bookween.core.model.SiteTime
import com.bookween.core.design.WriterBadge
import com.bookween.tokens.BookweenPalette
import java.time.Instant

/** The three tabs, whose DOM text on the site is lowercase and rendered capitalised. */
enum class ChatsTab(val label: String) { ALL("All"), UNREAD("Unread"), REQUESTS("Requests") }

/**
 * "Chats".
 *
 * The preview line is the reason this screen needs the crypto at all: the
 * server writes `preview: ""` for an encrypted last message, because it
 * cannot read one. A list that skipped decryption would be a column of blank
 * rows — which is what a "just the UI first" port ships.
 *
 * [previews] is the decrypted text by conversation id, resolved by the route.
 * A row with no entry yet says "Encrypted message", which is the site's own
 * placeholder and is true while the keys are still arriving.
 */
@Composable
fun ChatsScreen(
    conversations: List<ConversationDto>,
    modifier: Modifier = Modifier,
    now: Instant = Instant.now(),
    tab: ChatsTab = ChatsTab.ALL,
    query: String = "",
    previews: Map<String, String> = emptyMap(),
    /** Room under the last row for the bottom bar, which is drawn over it. */
    bottomInset: Dp = 0.dp,
    /**
     * True until the conversations have answered.
     *
     * Without it this screen said "No conversations yet." during every load —
     * a statement about the account that nothing had established.
     */
    loading: Boolean = false,
    onTab: (ChatsTab) -> Unit = {},
    onQuery: (String) -> Unit = {},
    onOpen: (ConversationDto) -> Unit = {},
    onNewChat: () -> Unit = {},
) {
    val requestCount = conversations.count { it.isRequest }
    val shown = conversations
        .filter { conversation ->
            when (tab) {
                ChatsTab.ALL -> !conversation.isRequest
                ChatsTab.UNREAD -> !conversation.isRequest && conversation.unread
                ChatsTab.REQUESTS -> conversation.isRequest
            }
        }
        .filter { query.isBlank() || it.name.contains(query.trim(), ignoreCase = true) }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(MessageTags.CHATS),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(BookweenPalette.chrome)
                .height(56.dp)
                .padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BookweenLabel("Chats", 20, BookweenPalette.text, FontWeight.W700, Modifier.weight(1f))
            TapTarget(onNewChat, size = 40.dp, tag = MessageTags.CHATS_NEW) {
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .background(BookweenPalette.accent.copy(alpha = 0.1f))
                        .border(1.dp, BookweenPalette.accent.copy(alpha = 0.4f), CircleShape)
                        .semantics { contentDescription = "New chat" },
                    contentAlignment = Alignment.Center,
                ) { BookweenLabel("✎", 15, BookweenPalette.accent, FontWeight.W700) }
            }
        }
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)

        Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
            FieldBox(
                value = query,
                onValueChange = onQuery,
                placeholder = "Search messages",
                tag = MessageTags.CHATS_SEARCH,
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for (entry in ChatsTab.entries) {
                TabChip(
                    // The site appends " (N)" to the requests tab only, and
                    // counts ALL requests rather than unread ones.
                    label = if (entry == ChatsTab.REQUESTS && requestCount > 0) {
                        "${entry.label} ($requestCount)"
                    } else {
                        entry.label
                    },
                    selected = entry == tab,
                    onClick = { onTab(entry) },
                    tag = MessageTags.tab(entry.name.lowercase()),
                )
            }
        }

        if (loading && conversations.isEmpty()) {
            ChatsSkeleton(bottomInset)
        } else if (shown.isEmpty()) {
            BookweenLabel(
                when (tab) {
                    ChatsTab.REQUESTS -> "No message requests."
                    ChatsTab.UNREAD -> "Nothing unread."
                    ChatsTab.ALL -> "No conversations yet."
                },
                14,
                BookweenPalette.textMuted,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 48.dp)
                    .testTag(MessageTags.CHATS_EMPTY),
                align = androidx.compose.ui.text.style.TextAlign.Center,
            )
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxWidth(),
                contentPadding = PaddingValues(bottom = bottomInset),
            ) {
                items(shown, key = { it.id }) { conversation ->
                    ConversationRow(
                        conversation = conversation,
                        preview = previews[conversation.id],
                        now = now,
                        onClick = { onOpen(conversation) },
                    )
                }
            }
        }
    }
}

@Composable
private fun TabChip(label: String, selected: Boolean, onClick: () -> Unit, tag: String) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(percent = 50))
            .background(if (selected) BookweenPalette.accent else BookweenPalette.input)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 8.dp)
            .testTag(tag),
    ) {
        BookweenLabel(
            label,
            13,
            if (selected) BookweenPalette.accentContrast else BookweenPalette.textMuted,
            FontWeight.W600,
        )
    }
}

@Composable
private fun ConversationRow(
    conversation: ConversationDto,
    preview: String?,
    now: Instant,
    onClick: () -> Unit,
) {
    Column(modifier = Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(72.dp)
                .padding(horizontal = 16.dp)
                .testTag(MessageTags.row(conversation.id)),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Avatar(conversation)
            Column(
                modifier = Modifier.weight(1f).padding(start = 12.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    BookweenLabel(
                        conversation.name,
                        15,
                        BookweenPalette.text,
                        if (conversation.unread) FontWeight.W700 else FontWeight.W500,
                        modifier = Modifier.weight(1f, fill = false),
                        maxLines = 1,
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
                    // Beside the name, after a middle dot — `conversation-row.tsx`
                    // draws `name · time` on one baseline, and the app pushed the
                    // time to the far right edge instead (founder, 2026-09-10).
                    // The difference is not cosmetic: a name long enough to reach
                    // the edge read as though the time belonged to the row rather
                    // than to the last message, and a row with no message at all
                    // still printed a time for the conversation itself.
                    BookweenLabel(
                        "· " + SiteTime.shortRelative(SiteTime.parse(conversation.lastMessageAt), now),
                        12,
                        // The site turns it accent while unread, with the name:
                        // the whole row is the thing asking to be read.
                        if (conversation.unread) BookweenPalette.accent else BookweenPalette.textMuted,
                        modifier = Modifier
                            .padding(start = 4.dp)
                            .testTag(MessageTags.time(conversation.id)),
                        maxLines = 1,
                    )
                }
                PreviewLine(conversation, preview)
            }
            if (conversation.unread) {
                Box(
                    modifier = Modifier
                        .padding(start = 10.dp)
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(BookweenPalette.accent),
                )
            }
        }
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
    }
}

/** Six rows of bones, on the conversation row's own 72dp measure. */
@Composable
private fun ChatsSkeleton(bottomInset: Dp) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(bottom = bottomInset)
            .testTag(MessageTags.CHATS_SKELETON),
    ) {
        repeat(6) {
            Row(
                modifier = Modifier.fillMaxWidth().height(72.dp).padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Bone(Modifier.size(44.dp), strong = true, shape = CircleShape)
                Column(
                    modifier = Modifier.weight(1f).padding(start = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Bone(Modifier.width(150.dp).height(14.dp), strong = true)
                    Bone(Modifier.width(210.dp).height(11.dp))
                }
            }
            HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
        }
    }
}

/**
 * The one line under a name.
 *
 * Three shapes, and the italic one matters: an encrypted preview this device
 * has not opened yet reads "Encrypted message" in italics, which is the site's
 * own placeholder. It is not an error — it is what a row says before its key
 * arrives, and what it says forever for a message sent before this device
 * existed.
 */
@Composable
private fun PreviewLine(conversation: ConversationDto, preview: String?) {
    val colour = if (conversation.unread) BookweenPalette.body else BookweenPalette.textMuted
    val text = preview ?: conversation.preview.takeIf { it.isNotEmpty() }
    if (text == null) {
        BasicText(
            text = ArticleText.build(
                listOf(Inline("Encrypted message", marks = setOf(Mark.ITALIC))),
                pairing = BookweenFonts.Interface,
            ),
            style = TextStyle(fontSize = 13.sp, color = colour),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        return
    }
    BasicText(
        text = ArticleText.build(
            listOf(Inline(if (conversation.lastMessageFromMe) "You: $text" else text)),
            pairing = BookweenFonts.Interface,
        ),
        style = TextStyle(fontSize = 13.sp, color = colour),
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
    )
}

/**
 * The avatar, in the colour the SERVER chose.
 *
 * A literal hex, not an index into a palette — the server sends
 * `avatarHexForId(otherUserId)` so the same person is the same colour in every
 * client. Hashing it again here would give two Bookweens two answers.
 */
@Composable
internal fun Avatar(conversation: ConversationDto, size: androidx.compose.ui.unit.Dp = 44.dp) {
    Box {
        val fill = runCatching {
            Color(android.graphics.Color.parseColor(conversation.color))
        }.getOrDefault(BookweenPalette.surface)
        if (conversation.image != null) {
            AsyncImage(
                model = conversation.image,
                contentDescription = null,
                modifier = Modifier.size(size).clip(CircleShape).background(fill),
            )
        } else {
            Box(
                modifier = Modifier.size(size).clip(CircleShape).background(fill),
                contentAlignment = Alignment.Center,
            ) {
                BookweenLabel(
                    conversation.initials,
                    (size.value / 2.75f).toInt().coerceAtLeast(11),
                    BookweenPalette.text,
                    FontWeight.W600,
                )
            }
        }
        if (conversation.online) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .size(12.dp)
                    .clip(CircleShape)
                    .background(BookweenPalette.canvas)
                    .padding(2.dp)
                    .clip(CircleShape)
                    .background(BookweenPalette.online),
            )
        }
    }
}

internal val CardRadius = BookweenForms.CardRadius
