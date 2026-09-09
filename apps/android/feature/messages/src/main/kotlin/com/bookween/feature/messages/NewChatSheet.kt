package com.bookween.feature.messages

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldBox
import com.bookween.core.model.WriterResultDto
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.MessageSource
import com.bookween.core.network.SearchResult
import com.bookween.tokens.BookweenPalette
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * "New chat".
 *
 * The same `/api/search` the search tab uses, filtered to people. The site
 * debounces it; so does this, for the same reason — a request per keystroke on
 * a search endpoint is a request per keystroke.
 */
@Composable
fun NewChatSheet(
    discovery: DiscoverySource,
    messages: MessageSource,
    modifier: Modifier = Modifier,
    onDismiss: () -> Unit = {},
    onStarted: (conversationId: String) -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var query by remember { mutableStateOf("") }
    var people by remember { mutableStateOf(emptyList<WriterResultDto>()) }
    var searching by remember { mutableStateOf(false) }
    var busyId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(query) {
        val term = query.trim()
        if (term.isEmpty()) {
            people = emptyList()
            searching = false
            return@LaunchedEffect
        }
        searching = true
        delay(SEARCH_DEBOUNCE_MILLIS)
        people = (discovery.search(term) as? SearchResult.Found)?.results?.writers.orEmpty()
        searching = false
    }

    BookweenBottomSheet(
        onDismiss = onDismiss,
        modifier = modifier,
        scrimLabel = "Close new chat",
        tag = MessageTags.NEW_CHAT,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            BookweenLabel("New chat", 18, BookweenPalette.text, FontWeight.W700)
            FieldBox(
                value = query,
                onValueChange = { query = it },
                placeholder = "Search people",
                tag = MessageTags.NEW_CHAT_SEARCH,
            )
            for (person in people) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                        .clickable(enabled = busyId == null) {
                            busyId = person.id
                            scope.launch {
                                // Find-or-create: pressing New chat on someone
                                // you already talk to lands in the thread you
                                // have rather than starting a second one.
                                messages.startConversation(person.id)?.let(onStarted)
                                busyId = null
                            }
                        }
                        .padding(vertical = 6.dp)
                        .testTag(MessageTags.person(person.id)),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (person.image != null) {
                        AsyncImage(
                            model = person.image,
                            contentDescription = null,
                            modifier = Modifier.size(36.dp).clip(CircleShape),
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(BookweenPalette.surface),
                        )
                    }
                    BookweenLabel(
                        person.name,
                        14,
                        BookweenPalette.text,
                        FontWeight.W500,
                        modifier = Modifier.padding(start = 12.dp).weight(1f),
                    )
                }
            }
            if (people.isEmpty() && query.isNotBlank()) {
                BookweenLabel(
                    if (searching) "Searching..." else "Nobody found.",
                    13,
                    BookweenPalette.textMuted,
                    align = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
                )
            }
        }
    }
}

private const val SEARCH_DEBOUNCE_MILLIS = 300L
