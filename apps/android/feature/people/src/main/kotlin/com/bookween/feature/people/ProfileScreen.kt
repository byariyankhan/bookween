package com.bookween.feature.people

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.WriterBadge
import com.bookween.core.design.TapTarget
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.BadgeDto
import com.bookween.core.network.PublicProfileDto
import com.bookween.core.network.ReadingStatsDto
import com.bookween.feature.feed.FeedScreen
import com.bookween.tokens.BookweenPalette

object ProfileTags {
    const val SCREEN = "profile:screen"
    const val BACK = "profile:back"
    const val NAME = "profile:name"
    const val BADGE = "profile:badge"
    const val BADGE_MEANING = "profile:badge-meaning"
    const val READER_SECTIONS = "profile:reader-sections"
    const val READING_DAYS = "profile:reading-days"
    const val FOLLOW = "profile:follow"
    const val FOLLOWERS = "profile:followers"
    const val EMPTY = "profile:empty"
    const val MISSING = "profile:missing"

    // Your own profile, and the things only it offers.
    const val EDIT = "profile:edit"
    const val AVATAR = "profile:avatar"
    const val FRIEND = "profile:friend"
    const val MESSAGE = "profile:message"
    const val ERROR = "profile:error"
}

/**
 * One writer or reader.
 *
 * What `/id/{code}` shows, in the order it shows it — the photo, the name and
 * badge, the bio, where they are, the follower count, and their articles.
 *
 * Two things the page has and this does not, because the page does not have
 * them either: how many people they FOLLOW (private here, and there is no
 * query for it anywhere) and the reading statistics, which appear only on
 * your own profile.
 */
@Composable
fun ProfileScreen(
    profile: PublicProfileDto,
    modifier: Modifier = Modifier,
    following: Boolean = profile.isFollowing,
    friendStatus: String = profile.friendStatus,
    /** True when this is the reader's own profile: a different set of actions. */
    isSelf: Boolean = false,
    busy: Boolean = false,
    error: String? = null,
    onBack: () -> Unit = {},
    onFollow: () -> Unit = {},
    onFriend: () -> Unit = {},
    onMessage: () -> Unit = {},
    onEdit: () -> Unit = {},
    onChangeAvatar: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
) {
    var explaining by remember { mutableStateOf(false) }

    Box(modifier = modifier.fillMaxSize()) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .systemBarsPadding()
            .testTag(ProfileTags.SCREEN),
    ) {
        Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            TapTarget(onBack, tag = ProfileTags.BACK) {
                Icon(
                    Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Back",
                    tint = BookweenPalette.text,
                    modifier = Modifier.size(20.dp),
                )
            }
        }

        // The header scrolls WITH the articles, the way the page does. Pinned
        // above them, a long bio on a small screen pushes the feed off the
        // display and there is no way to reach it.
        FeedScreen(
            posts = profile.posts,
            onOpen = onOpen,
            header = {
                ProfileHeader(
                    profile = profile,
                    following = following,
                    friendStatus = friendStatus,
                    isSelf = isSelf,
                    busy = busy,
                    error = error,
                    onFollow = onFollow,
                    onFriend = onFriend,
                    onMessage = onMessage,
                    onEdit = onEdit,
                    onChangeAvatar = onChangeAvatar,
                    onBadge = { explaining = true },
                )
            },
        )
    }

    // An overlay at the ROOT, not a child of the scrolling column: the sheet
    // scrolls its own content, and a scrollable inside a scrollable is
    // measured with an infinite height and crashes on the spot.
    profile.badge?.takeIf { explaining }?.let { badge ->
        BadgeExplainer(badge, onDismiss = { explaining = false })
    }
    }
}

@Composable
private fun ProfileHeader(
    profile: PublicProfileDto,
    following: Boolean,
    friendStatus: String,
    isSelf: Boolean,
    busy: Boolean,
    error: String?,
    onFollow: () -> Unit,
    onFriend: () -> Unit,
    onMessage: () -> Unit,
    onEdit: () -> Unit,
    onChangeAvatar: () -> Unit,
    onBadge: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            modifier = Modifier
                .size(88.dp)
                .clip(CircleShape)
                .background(BookweenPalette.surface)
                // Tappable only on your OWN profile: this is where a photo is
                // changed, and there is nothing to change on someone else's.
                .then(if (isSelf) Modifier.clickable(onClick = onChangeAvatar) else Modifier)
                .then(if (isSelf) Modifier.testTag(ProfileTags.AVATAR) else Modifier),
            contentAlignment = Alignment.Center,
        ) {
            if (profile.image != null) {
                AsyncImage(
                    model = profile.image,
                    contentDescription = profile.name,
                    modifier = Modifier.size(88.dp).clip(CircleShape),
                )
            } else {
                BookweenLabel(initialsOf(profile.name), 28, BookweenPalette.textMuted, FontWeight.W600)
            }
        }

        // Name and badge on ONE line, the badge immediately after the name.
        //
        // The app drew the category's LABEL as an outlined chip on its own
        // line instead. That is not what the site does anywhere: the badge is
        // an icon beside a name on every surface, and its words are what you
        // get when you tap it. A chip that says "Verified Author" under a name
        // is a second badge design, which is the exact thing the founder's
        // one-badge rule exists to prevent.
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            BookweenLabel(
                profile.name, 22, BookweenPalette.text, FontWeight.W700,
                modifier = Modifier.weight(1f, fill = false).testTag(ProfileTags.NAME), lineHeight = 30,
            )
            profile.badge?.let { badge ->
                WriterBadge(
                    badge.slug,
                    size = 18.dp,
                    modifier = Modifier
                        .clickable(onClick = onBadge)
                        .testTag(ProfileTags.BADGE),
                )
            }
        }



        if (profile.bio.isNotBlank()) {
            BookweenLabel(
                profile.bio, 14, BookweenPalette.textSecondary, lineHeight = 22,
                modifier = Modifier.fillMaxWidth(), align = TextAlign.Center,
            )
        }

        profile.location?.takeIf { it.isNotBlank() }?.let {
            BookweenLabel(it, 13, BookweenPalette.textMuted)
        }

        BookweenLabel(
            // Singular and plural, because "1 followers" is the kind of thing
            // a reader notices and nobody fixes.
            if (profile.followers == 1) "1 follower" else "${profile.followers} followers",
            13, BookweenPalette.textMuted,
            modifier = Modifier.testTag(ProfileTags.FOLLOWERS),
        )

        if (isSelf) {
            // Your own profile has no Follow, no Friend and no Message — the
            // server refuses all three against yourself. What it has instead
            // is the one thing only you can do here.
            ActionButton(
                label = "Edit profile",
                filled = false,
                busy = busy,
                onClick = onEdit,
                tag = ProfileTags.EDIT,
            )
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                // Only a writer can be followed — the server refuses a reader
                // with "Only writers can be followed", so offering the button
                // to everyone would be offering a refusal.
                if (profile.isWriter) {
                    FollowButton(following, busy, onFollow)
                }
                // And only a READER can be friended: a writer keeps existing
                // friendships and may accept a pending request, but cannot
                // receive new ones. So the button appears where it can work.
                if (!profile.isWriter || friendStatus != "none") {
                    ActionButton(
                        label = friendLabel(friendStatus),
                        filled = friendStatus == "pending-received",
                        busy = busy,
                        onClick = onFriend,
                        tag = ProfileTags.FRIEND,
                    )
                }
                ActionButton(
                    label = "Message",
                    filled = false,
                    busy = busy,
                    onClick = onMessage,
                    tag = ProfileTags.MESSAGE,
                )
            }
        }

        error?.let {
            BookweenLabel(
                it, 12, BookweenPalette.error, align = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().testTag(ProfileTags.ERROR),
            )
        }

        // A reader's profile IS these two sections; a writer's page does not
        // draw them, and neither does this.
        if (!profile.isWriter) {
            Spacer(Modifier.height(24.dp))
            ReaderSections(profile, isSelf)
        }

        HorizontalDivider(
            thickness = 1.dp,
            color = BookweenPalette.border,
            modifier = Modifier.padding(top = 16.dp),
        )

        if (profile.posts.isEmpty()) {
            BookweenLabel(
                if (profile.isWriter) "Nothing published yet." else "Readers don't publish articles.",
                14, BookweenPalette.textMuted, align = TextAlign.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 32.dp)
                    .testTag(ProfileTags.EMPTY),
            )
        }
    }
}

/**
 * Follow, or stop.
 *
 * Pessimistic, like the site: the label changes on a 2xx and not before.
 * Optimism here would show "Following" for a call the server refused, and the
 * refusals are real — you cannot follow yourself, and a reader cannot be
 * followed at all.
 */
@Composable
private fun FollowButton(following: Boolean, busy: Boolean, onFollow: () -> Unit) {
    val fill = if (following) BookweenPalette.input else BookweenPalette.accent
    val edge = if (following) BookweenPalette.border else BookweenPalette.accent
    val ink = if (following) BookweenPalette.text else BookweenPalette.accentContrast
    Box(
        modifier = Modifier
            .padding(top = 8.dp)
            .height(40.dp)
            .clip(RoundedCornerShape(percent = 50))
            .background(fill)
            .border(1.dp, edge, RoundedCornerShape(percent = 50))
            .clickable(enabled = !busy, onClick = onFollow)
            .padding(horizontal = 24.dp)
            .testTag(ProfileTags.FOLLOW),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            if (following) "Following" else "Follow",
            14, ink.copy(alpha = if (busy) 0.5f else 1f), FontWeight.W600,
        )
    }
}

/** A profile code nobody holds. */
@Composable
fun ProfileMissingScreen(modifier: Modifier = Modifier, onBack: () -> Unit = {}) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .systemBarsPadding()
            .padding(32.dp)
            .testTag(ProfileTags.MISSING),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        BookweenLabel("Profile not found", 18, BookweenPalette.text, FontWeight.W600)
        BookweenLabel(
            "This profile may have been removed.", 14, BookweenPalette.textMuted,
            modifier = Modifier.padding(top = 8.dp),
        )
        Box(modifier = Modifier.padding(top = 16.dp)) {
            TapTarget(onBack, tag = ProfileTags.BACK) {
                BookweenLabel("Go back", 14, BookweenPalette.accent, FontWeight.W600)
            }
        }
    }
}

/**
 * The first letter of each of the first two words.
 *
 * Only used when the server has not supplied initials of its own — the strip
 * gets them from the server precisely so every surface initials a Bengali name
 * the same way.
 */
internal fun initialsOf(name: String): String =
    name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }.take(2)
        .joinToString("") { it.take(1) }
        .ifEmpty { "?" }


/**
 * What the friend button says, given where the two of you stand.
 *
 * Four states and four words, because they ask for different things: one is an
 * offer, one is a withdrawal, one is an answer to someone else, and one is a
 * relationship you already have.
 */
internal fun friendLabel(status: String): String = when (status) {
    "friends" -> "Friends"
    "pending-sent" -> "Requested"
    "pending-received" -> "Accept request"
    else -> "Add friend"
}

/** The pill the profile draws for everything that is not Follow. */
@Composable
private fun ActionButton(
    label: String,
    filled: Boolean,
    busy: Boolean,
    onClick: () -> Unit,
    tag: String,
) {
    Box(
        modifier = Modifier
            .padding(top = 8.dp)
            .height(40.dp)
            .clip(RoundedCornerShape(percent = 50))
            .background(if (filled) BookweenPalette.accent else BookweenPalette.input)
            .border(
                1.dp,
                if (filled) BookweenPalette.accent else BookweenPalette.border,
                RoundedCornerShape(percent = 50),
            )
            .clickable(enabled = !busy, onClick = onClick)
            .padding(horizontal = 20.dp)
            .testTag(tag),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            label,
            14,
            if (filled) BookweenPalette.accentContrast else BookweenPalette.text,
            FontWeight.W600,
        )
    }
}


/**
 * What a badge means, in the category's own words.
 *
 * `label` and `meaning` come from the DB-managed category row, not a constant
 * compiled into this build — an admin renaming a category renames it here on
 * the next request, which is the reason the API sends both.
 */
@Composable
private fun BadgeExplainer(badge: BadgeDto, onDismiss: () -> Unit) {
    BookweenBottomSheet(onDismiss = onDismiss, scrimLabel = "Close") {
        Column(modifier = Modifier.padding(20.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                WriterBadge(badge.slug, size = 36.dp)
                Column {
                    BookweenLabel(badge.label, 15, BookweenPalette.text, FontWeight.W700, lineHeight = 20)
                    BookweenLabel(
                        "BOOKWEEN VERIFICATION",
                        11,
                        BookweenPalette.textMuted,
                        FontWeight.W500,
                        modifier = Modifier.padding(top = 2.dp),
                    )
                }
            }
            Spacer(
                Modifier
                    .padding(top = 14.dp)
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(BookweenPalette.border),
            )
            BookweenLabel(
                badge.meaning,
                13,
                BookweenPalette.textMuted,
                lineHeight = 21,
                modifier = Modifier.padding(top = 14.dp).testTag(ProfileTags.BADGE_MEANING),
            )
        }
    }
}

/**
 * Interests, and Reading Activity — the two sections a READER's profile is.
 *
 * Both were missing. A reader's profile ended at "Readers don't publish
 * articles", which is the one line on it that is not their profile; the page
 * draws these to every visitor, because reading activity is deliberately
 * public (the founder's call — the point is letting friends see and compare).
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ReaderSections(profile: PublicProfileDto, isSelf: Boolean) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .testTag(ProfileTags.READER_SECTIONS),
        verticalArrangement = Arrangement.spacedBy(24.dp),
    ) {
        Column {
            SectionHeading("Interests")
            if (profile.interests.isEmpty()) {
                BookweenLabel(
                    // The site says a different sentence to the owner, because
                    // only the owner can do anything about it.
                    if (isSelf) "No interests added yet — add some in Settings."
                    else "No interests added yet.",
                    13, BookweenPalette.textMuted,
                    modifier = Modifier.padding(top = 8.dp),
                )
            } else {
                FlowRow(
                    modifier = Modifier.padding(top = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (interest in profile.interests) {
                        BookweenLabel(
                            interest.label, 12, BookweenPalette.text, FontWeight.W500,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(BookweenPalette.card)
                                .border(1.dp, BookweenPalette.border, RoundedCornerShape(8.dp))
                                .padding(horizontal = 11.dp, vertical = 6.dp),
                        )
                    }
                }
            }
        }

        profile.readingStats?.let { stats -> ReadingActivity(stats) }
    }
}

@Composable
private fun ReadingActivity(stats: ReadingStatsDto) {
    Column {
        SectionHeading("Reading Activity")
        Column(
            modifier = Modifier
                .padding(top = 12.dp)
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(BookweenPalette.card)
                .border(1.dp, BookweenPalette.border, RoundedCornerShape(12.dp))
                .padding(16.dp),
        ) {
            Row(modifier = Modifier.fillMaxWidth()) {
                Period(
                    "THIS MONTH", highlighted = true,
                    articles = stats.monthArticles, avgMinutes = stats.monthAvgMinutes,
                    modifier = Modifier.weight(1f),
                )
                Box(Modifier.width(1.dp).height(96.dp).background(BookweenPalette.border))
                Period(
                    "LIFETIME", highlighted = false,
                    articles = stats.lifetimeArticles, avgMinutes = stats.lifetimeAvgMinutes,
                    modifier = Modifier.weight(1f).padding(start = 16.dp),
                )
            }
            Box(
                Modifier.padding(top = 16.dp).fillMaxWidth().height(1.dp)
                    .background(BookweenPalette.border),
            )
            Row(
                modifier = Modifier.padding(top = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Box(Modifier.size(6.dp).clip(CircleShape).background(BookweenPalette.accentSoft))
                BookweenLabel(
                    // Singular and plural, as the site writes it.
                    "${stats.readingDaysThisMonth} reading day" +
                        (if (stats.readingDaysThisMonth == 1) "" else "s") + " this month",
                    11, BookweenPalette.textMuted, FontWeight.W500,
                    modifier = Modifier.testTag(ProfileTags.READING_DAYS),
                )
            }
        }
    }
}

@Composable
private fun Period(
    label: String,
    highlighted: Boolean,
    articles: Int,
    avgMinutes: Double,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        BookweenLabel(
            label, 10, if (highlighted) BookweenPalette.accentSoft else BookweenPalette.textMuted,
            FontWeight.W600,
            modifier = Modifier
                .clip(RoundedCornerShape(percent = 50))
                .background(
                    if (highlighted) BookweenPalette.accent.copy(alpha = 0.2f)
                    else BookweenPalette.surface,
                )
                .padding(horizontal = 10.dp, vertical = 4.dp),
        )
        Metric(BookweenIcons.openBook, articles.toString(), "articles read")
        Metric(
            BookweenIcons.clock,
            // An account that has read nothing has no average to state, and a
            // fabricated "0.0 min" would read as a measurement.
            if (avgMinutes > 0) String.format(java.util.Locale.US, "%.1f min", avgMinutes) else "—",
            "avg reading time",
        )
    }
}

@Composable
private fun Metric(icon: Int, value: String, label: String) {
    Row(
        modifier = Modifier.padding(top = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(
            painter = painterResource(icon),
            contentDescription = null,
            tint = BookweenPalette.accentSoft,
            modifier = Modifier.size(18.dp),
        )
        Column {
            BookweenLabel(value, 16, BookweenPalette.text, FontWeight.W700)
            BookweenLabel(label, 11, BookweenPalette.textMuted)
        }
    }
}

@Composable
private fun SectionHeading(text: String) {
    BookweenLabel(text.uppercase(), 12, BookweenPalette.textMuted, FontWeight.W600)
}
