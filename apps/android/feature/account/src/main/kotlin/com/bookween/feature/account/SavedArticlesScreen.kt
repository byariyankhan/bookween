package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.design.TapTarget
import com.bookween.core.network.BookmarkFolderDto
import com.bookween.core.network.SavedPostDto
import com.bookween.core.model.PostPreviewDto
import com.bookween.feature.feed.FeedCardSkeleton
import com.bookween.feature.feed.PostCard
import com.bookween.tokens.BookweenPalette

object SavedArticlesTags {
    const val SCREEN = "saved:screen"
    const val SEARCH_TOGGLE = "saved:search-toggle"
    const val SEARCH = "saved:search"
    const val COUNT = "saved:count"
    const val SORT = "saved:sort"
    const val NEW_FOLDER = "saved:new-folder"
    const val FOLDER_SHEET = "saved:folder-sheet"
    const val FOLDER_NAME = "saved:folder-name"
    const val EMPTY = "saved:empty"
    const val SKELETON = "saved:skeleton"
    const val NONE_FOUND = "saved:none-found"
    const val ERROR = "saved:error"
    fun folder(id: String) = "saved:folder:$id"
    fun file(postId: String, folderId: String) = "saved:file:$postId:$folderId"
}

/** Recent, Oldest, Title — the page's own three, in its own order. */
enum class SavedSort(val label: String) { RECENT("Recent"), OLDEST("Oldest"), TITLE("Title") }

/**
 * Saved Articles — `bookmarks-page.tsx`.
 *
 * The account menu's first row, and until now it opened a browser: /bookmarks
 * is a server component reading Postgres directly, so there was nothing an
 * app could build a screen from. `GET /api/v1/me/bookmarks` was added for
 * this, and it answers what the page renders rather than what the tables
 * hold — the same cards, each with the folders it is filed in.
 *
 * Everything the page has is here: the search, the folder pills, the count,
 * the sort, the per-card folder chips, the remove affordance on the card
 * itself, the empty state and the create-folder dialog. A phone gets one
 * column, which is what the page's grid does below `md` anyway.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SavedArticlesScreen(
    posts: List<SavedPostDto>,
    folders: List<BookmarkFolderDto>,
    modifier: Modifier = Modifier,
    error: String? = null,
    /** True until the bookmarks have answered — see [SavedArticlesTags.SKELETON]. */
    loading: Boolean = false,
    onBack: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onRemove: (PostPreviewDto) -> Unit = {},
    onToggleFolder: (postId: String, folderId: String) -> Unit = { _, _ -> },
    onCreateFolder: (String) -> Unit = {},
    onExplore: () -> Unit = {},
) {
    var activeFolder by remember { mutableStateOf("all") }
    var searching by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    var sort by remember { mutableStateOf(SavedSort.RECENT) }
    var naming by remember { mutableStateOf(false) }

    val ownFolders = folders.filterNot { it.isSystem }
    val visible = posts
        .filter { activeFolder == "all" || it.folderIds.contains(activeFolder) }
        .filter {
            query.isBlank() ||
                it.post.title.contains(query, ignoreCase = true) ||
                it.post.authorName.contains(query, ignoreCase = true)
        }
        .let { list ->
            when (sort) {
                // The list arrives newest-saved first, so Recent is the
                // server's order and Oldest is that order reversed — neither
                // re-sorts by a date the card does not carry.
                SavedSort.RECENT -> list
                SavedSort.OLDEST -> list.reversed()
                SavedSort.TITLE -> list.sortedBy { it.post.title.lowercase() }
            }
        }

    Box(modifier = modifier.fillMaxSize().background(BookweenPalette.canvas)) {
        Column(modifier = Modifier.fillMaxSize().testTag(SavedArticlesTags.SCREEN)) {
            AccountHeader(
                // The page titles itself "Bookmarks" even though the menu row
                // says Saved Articles. Both are the site's own words.
                "Bookmarks",
                onBack,
                trailing = {
                    TapTarget(
                        { searching = !searching },
                        tag = SavedArticlesTags.SEARCH_TOGGLE,
                    ) {
                        Icon(
                            painter = painterResource(BookweenIcons.search),
                            contentDescription = "Search bookmarks",
                            tint = BookweenPalette.text,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                },
            )

            if (searching) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(BookweenPalette.chrome)
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(40.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(BookweenPalette.input)
                            .padding(horizontal = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            painter = painterResource(BookweenIcons.search),
                            contentDescription = null,
                            tint = BookweenPalette.textMuted,
                            modifier = Modifier.size(16.dp),
                        )
                        Box(modifier = Modifier.weight(1f)) {
                            if (query.isEmpty()) {
                                BookweenLabel("Search saved articles", 14, BookweenPalette.textMuted)
                            }
                            BasicTextField(
                                value = query,
                                onValueChange = { query = it },
                                singleLine = true,
                                textStyle = TextStyle(fontSize = 14.sp, color = BookweenPalette.text),
                                cursorBrush = SolidColor(BookweenPalette.accent),
                                modifier = Modifier.fillMaxWidth().testTag(SavedArticlesTags.SEARCH),
                            )
                        }
                    }
                }
            }

            LazyColumn(modifier = Modifier.fillMaxSize()) {
                item {
                    Column {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            for (folder in folders) {
                                Pill(
                                    folder.name,
                                    active = folder.id == activeFolder,
                                    tag = SavedArticlesTags.folder(folder.id),
                                ) { activeFolder = folder.id }
                            }
                        }
                        Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp)
                                .padding(top = 10.dp, bottom = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            BookweenLabel(
                                // Singular and plural, because "1 saved
                                // articles" is the kind of thing a reader
                                // notices and nobody fixes.
                                if (posts.size == 1) "1 saved article"
                                else "${posts.size} saved articles",
                                12, BookweenPalette.textMuted,
                                modifier = Modifier.testTag(SavedArticlesTags.COUNT),
                            )
                            BookweenLabel(
                                "+ New folder", 12, BookweenPalette.accent, FontWeight.W600,
                                modifier = Modifier
                                    .padding(start = 16.dp)
                                    .clickable { naming = true }
                                    .testTag(SavedArticlesTags.NEW_FOLDER),
                            )
                            Box(modifier = Modifier.weight(1f))
                            Row(
                                modifier = Modifier
                                    .clickable {
                                        sort = SavedSort.entries[(sort.ordinal + 1) % SavedSort.entries.size]
                                    }
                                    .testTag(SavedArticlesTags.SORT),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                BookweenLabel("Sort by ${sort.label}", 12, BookweenPalette.textMuted)
                                BookweenLabel("⌄", 12, BookweenPalette.textMuted)
                            }
                        }
                    }
                }

                if (loading && posts.isEmpty()) {
                    // "You haven't saved anything yet" is a claim about the
                    // account; until the list answers, the honest thing on the
                    // screen is the shape of what is coming.
                    items(3) {
                        FeedCardSkeleton(modifier = Modifier.testTag(SavedArticlesTags.SKELETON))
                    }
                } else if (posts.isEmpty()) {
                    item { EmptyBookmarks(onExplore) }
                } else if (visible.isEmpty()) {
                    item {
                        BookweenLabel(
                            "No saved articles found.", 14, BookweenPalette.textMuted,
                            align = TextAlign.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 64.dp)
                                .testTag(SavedArticlesTags.NONE_FOUND),
                        )
                    }
                } else {
                    items(visible, key = { it.post.id }) { saved ->
                        Column {
                            PostCard(
                                saved.post,
                                onOpen = { onOpen(saved.post) },
                                onRemoveBookmark = { onRemove(saved.post) },
                            )
                            // File it into a folder. Only once the reader has
                            // made one — there is nothing to file into before.
                            if (ownFolders.isNotEmpty()) {
                                FlowRow(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 16.dp)
                                        .padding(bottom = 20.dp),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    for (folder in ownFolders) {
                                        val filed = saved.folderIds.contains(folder.id)
                                        Pill(
                                            folder.name,
                                            active = filed,
                                            tag = SavedArticlesTags.file(saved.post.id, folder.id),
                                            small = true,
                                        ) { onToggleFolder(saved.post.id, folder.id) }
                                    }
                                }
                            }
                        }
                    }
                }

                error?.let {
                    item {
                        BookweenLabel(
                            it, 12, BookweenPalette.error, align = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth().padding(16.dp)
                                .testTag(SavedArticlesTags.ERROR),
                        )
                    }
                }
            }
        }

        if (naming) {
            FolderSheet(
                onDismiss = { naming = false },
                onCreate = { name -> naming = false; onCreateFolder(name) },
            )
        }
    }
}

@Composable
private fun EmptyBookmarks(onExplore: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(16.dp)
            .heightIn(min = 360.dp)
            .clip(RoundedCornerShape(14.dp))
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
            .padding(24.dp)
            .testTag(SavedArticlesTags.EMPTY),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Icon(
            painter = painterResource(BookweenIcons.bookmarkFilled),
            contentDescription = null,
            tint = BookweenPalette.textMuted,
            modifier = Modifier.size(64.dp),
        )
        BookweenLabel(
            "No saved articles yet", 20, BookweenPalette.text, FontWeight.W700,
            modifier = Modifier.padding(top = 20.dp),
        )
        BookweenLabel(
            "Start bookmarking articles you want to read later.",
            14, BookweenPalette.textMuted, lineHeight = 24, align = TextAlign.Center,
            modifier = Modifier.padding(top = 8.dp),
        )
        Box(modifier = Modifier.padding(top = 24.dp)) {
            PrimaryButton("Explore Articles", onClick = onExplore)
        }
    }
}

@Composable
private fun FolderSheet(onDismiss: () -> Unit, onCreate: (String) -> Unit) {
    var name by remember { mutableStateOf("") }
    com.bookween.core.design.BookweenBottomSheet(
        onDismiss = onDismiss,
        scrimLabel = "Close create folder",
        tag = SavedArticlesTags.FOLDER_SHEET,
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            BookweenLabel("Create folder", 18, BookweenPalette.text, FontWeight.W700)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(44.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(BookweenPalette.input)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(10.dp))
                    .padding(horizontal = 14.dp),
                contentAlignment = Alignment.CenterStart,
            ) {
                if (name.isEmpty()) {
                    BookweenLabel("Folder name", 14, BookweenPalette.textMuted)
                }
                BasicTextField(
                    value = name,
                    // 60 is the server's own cap, applied as you type rather
                    // than trimmed on save.
                    onValueChange = { if (it.length <= 60) name = it },
                    singleLine = true,
                    textStyle = TextStyle(fontSize = 14.sp, color = BookweenPalette.text),
                    cursorBrush = SolidColor(BookweenPalette.accent),
                    modifier = Modifier.fillMaxWidth().testTag(SavedArticlesTags.FOLDER_NAME),
                )
            }
            PrimaryButton(
                "Create",
                enabled = name.isNotBlank(),
                onClick = { onCreate(name.trim()) },
            )
        }
    }
}

/** The site's filter pill, and its smaller twin under a card. */
@Composable
private fun Pill(
    label: String,
    active: Boolean,
    tag: String,
    small: Boolean = false,
    onClick: () -> Unit,
) {
    BookweenLabel(
        label,
        if (small) 11 else 13,
        if (active) BookweenPalette.accent else BookweenPalette.textMuted,
        if (active) FontWeight.W600 else FontWeight.W500,
        maxLines = 1,
        modifier = Modifier
            .clip(RoundedCornerShape(percent = 50))
            .background(if (active && !small) BookweenPalette.accent.copy(alpha = 0.15f) else BookweenPalette.surface)
            .border(
                1.dp,
                if (active) BookweenPalette.accent else BookweenPalette.border,
                RoundedCornerShape(percent = 50),
            )
            .clickable(onClick = onClick)
            .padding(horizontal = if (small) 10.dp else 14.dp, vertical = if (small) 4.dp else 7.dp)
            .testTag(tag),
    )
}
