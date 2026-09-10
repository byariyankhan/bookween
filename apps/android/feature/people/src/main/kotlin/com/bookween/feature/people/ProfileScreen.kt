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
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.TapTarget
import com.bookween.core.design.WriterBadge
import com.bookween.core.model.Money
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.SiteTime
import com.bookween.core.network.BadgeDto
import com.bookween.core.network.PublicProfileDto
import com.bookween.core.network.ReadingStatsDto
import com.bookween.core.network.SeriesSummaryDto
import com.bookween.core.network.ServiceItemDto
import com.bookween.feature.feed.FeedScreen
import com.bookween.feature.feed.PostOwnerActions
import com.bookween.tokens.BookweenPalette

object ProfileTags {
    const val SCREEN = "profile:screen"

    /** The profile's own shape, shimmering, while it is fetched. */
    const val SKELETON = "profile:skeleton"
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

    const val FRIEND = "profile:friend"
    const val DECLINE = "profile:decline"
    const val MESSAGE = "profile:message"
    const val ERROR = "profile:error"
    const val SHARE = "profile:share"

    /** The presence line the page draws beside the place. */
    const val ACTIVITY = "profile:activity"

    /**
     * Your own profile edits itself in place.
     *
     * There is no "Edit profile" button on either layout — the founder's
     * direction, written into `reader-profile.tsx`: "you tap the thing you
     * want to change". Tapping the photo, the bio or the location opens that
     * field's own sheet. The app had a button that went to Settings instead,
     * which is a control the site does not have.
     */
    const val AVATAR = "profile:avatar"
    const val BIO = "profile:bio"
    const val LOCATION = "profile:location"

    // ---- the writer layout -------------------------------------------
    const val ARTICLES = "profile:articles"
    const val MEMBERSHIP = "profile:membership"

    /** The membership card's own button — Set up / $4.99/mo / Manage / Join. */
    const val MEMBERSHIP_ACTION = "profile:membership-action"

    /** The About shelf's own body — the header bio can carry the same words. */
    const val ABOUT = "profile:about"

    /** "Manage series" and "Create a series", the owner's two ways in. */
    const val SERIES_MANAGE = "profile:series-manage"

    /** The owner's add tile on the Books/Portfolio/Services shelf. */
    const val SERVICE_ADD = "profile:service-add"

    fun tab(name: String) = "profile:tab:$name"
    fun series(id: String) = "profile:series:$id"
    fun service(id: String) = "profile:service:$id"
}

/**
 * The writer profile's five shelves, in the site's own order.
 *
 * A reader's profile has none of these: it has interests and reading
 * activity instead. Which layout an account gets is decided by one thing —
 * a staff-approved verification — and never by who is looking.
 */
enum class WriterTab(val label: String) {
    ARTICLES("Articles"),
    MEMBER_ONLY("Member-only"),
    SERIES("Series"),
    SERVICES("Services"),
    ABOUT("About"),
}

/**
 * One writer or reader.
 *
 * TWO layouts, exactly as the site has two components: `writer-profile.tsx`
 * for an account with a staff-approved verification category, and
 * `reader-profile.tsx` for everyone else. The difference is not decoration —
 * a writer has articles, two stats, five shelves and a membership card; a
 * reader has interests and reading activity, and cannot be followed at all.
 * Which layout you get is decided by the TARGET's role, never by who is
 * looking.
 *
 * Two things both pages have and this does not, because the pages do not have
 * them either: how many people someone FOLLOWS (private on this site, and
 * there is no query for it anywhere) and an "Edit profile" button.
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
    onDeclineFriend: () -> Unit = {},
    onMessage: () -> Unit = {},
    onShare: () -> Unit = {},
    /** Tap-to-edit, your own profile only. There is no Edit button. */
    onEditPhoto: () -> Unit = {},
    onEditBio: () -> Unit = {},
    onEditLocation: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    /** Writer layout: a shelf, an item on one, and the membership card. */
    onSeries: (SeriesSummaryDto) -> Unit = {},
    onManageSeries: () -> Unit = {},
    onService: (ServiceItemDto) -> Unit = {},
    onAddService: () -> Unit = {},
    onMembership: () -> Unit = {},
    /**
     * The author's own kebab on their own article cards — Edit and Delete, as
     * `post-manage-menu.tsx` draws them. Null for a visitor, which is every
     * profile but your own.
     */
    owner: ((PostPreviewDto) -> PostOwnerActions)? = null,
) {
    var explaining by remember { mutableStateOf(false) }
    // Local, like the site's: tapping a tab does not change where you are.
    var tab by remember(profile.code) { mutableStateOf(WriterTab.ARTICLES) }

    Box(modifier = modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(BookweenPalette.canvas)
                .systemBarsPadding()
                .testTag(ProfileTags.SCREEN),
        ) {
            TitleRow(
                title = if (isSelf) "My Profile" else profile.name,
                onBack = onBack,
                onShare = onShare,
            )

            // The header scrolls WITH whatever is under it, the way the page
            // does. Pinned above, a long bio on a small screen pushes the rest
            // off the display and there is no way to reach it.
            //
            // A WRITER's shelves are five tabs and only one of them is a list
            // of articles; a READER has no articles at all. So the feed list
            // is the writer's Articles/Member-only tab and nothing else —
            // every other shelf, and the whole reader layout, is drawn in the
            // header slot.
            val shelf = when {
                !profile.isWriter -> emptyList()
                tab == WriterTab.ARTICLES -> profile.posts.filterNot { it.membersOnly }
                tab == WriterTab.MEMBER_ONLY -> profile.posts.filter { it.membersOnly }
                else -> emptyList()
            }

            FeedScreen(
                posts = shelf,
                onOpen = onOpen,
                owner = owner,
                header = {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        if (profile.isWriter) {
                            WriterHeader(
                                profile = profile,
                                following = following,
                                friendStatus = friendStatus,
                                isSelf = isSelf,
                                busy = busy,
                                error = error,
                                onFollow = onFollow,
                                onFriend = onFriend,
                                onDeclineFriend = onDeclineFriend,
                                onMessage = onMessage,
                                onEditPhoto = onEditPhoto,
                                onEditBio = onEditBio,
                                onEditLocation = onEditLocation,
                                onBadge = { explaining = true },
                                onMembership = onMembership,
                            )
                            Tabs(tab, profile.servicesLabel, onTab = { tab = it })
                            // Everything that is not a list of articles. The
                            // two that are — Articles and Member-only — are
                            // the feed under this header.
                            when (tab) {
                                WriterTab.SERIES ->
                                    SeriesShelf(profile.series, isSelf, onSeries, onManageSeries)

                                WriterTab.SERVICES -> ServicesShelf(
                                    profile.services,
                                    profile.servicesLabel,
                                    isSelf,
                                    onService,
                                    onAddService,
                                )

                                WriterTab.ABOUT -> AboutShelf(profile)

                                else -> if (shelf.isEmpty()) {
                                    EmptyTab(
                                        when {
                                            tab == WriterTab.ARTICLES -> "No articles published yet."
                                            isSelf -> "You haven't published anything member-only yet."
                                            else -> "No member-only articles yet."
                                        },
                                    )
                                }
                            }
                        } else {
                            ReaderHeader(
                                profile = profile,
                                friendStatus = friendStatus,
                                isSelf = isSelf,
                                busy = busy,
                                error = error,
                                onFriend = onFriend,
                                onDeclineFriend = onDeclineFriend,
                                onMessage = onMessage,
                                onEditPhoto = onEditPhoto,
                                onEditBio = onEditBio,
                                onEditLocation = onEditLocation,
                            )
                        }
                    }
                },
            )
        }

        // An overlay at the ROOT, not a child of the scrolling column: the
        // sheet scrolls its own content, and a scrollable inside a scrollable
        // is measured with an infinite height and crashes on the spot.
        profile.badge?.takeIf { explaining }?.let { badge ->
            BadgeExplainer(badge, onDismiss = { explaining = false })
        }
    }
}

/** Back, the title, Share — the row the page draws above both layouts. */
@Composable
private fun TitleRow(title: String, onBack: () -> Unit, onShare: () -> Unit) {
    Column {
        Row(
            modifier = Modifier.fillMaxWidth().padding(end = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TapTarget(onBack, tag = ProfileTags.BACK) {
                Icon(
                    Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Back",
                    tint = BookweenPalette.text,
                    modifier = Modifier.size(20.dp),
                )
            }
            // Your own profile is titled "My Profile" rather than your own
            // name, which is how you know it is yours.
            BookweenLabel(
                title, 16, BookweenPalette.text, FontWeight.W700,
                modifier = Modifier.weight(1f).padding(start = 4.dp), maxLines = 1,
            )
            TapTarget(onShare, tag = ProfileTags.SHARE) {
                Icon(
                    painter = painterResource(BookweenIcons.share),
                    contentDescription = "Share profile",
                    tint = BookweenPalette.text,
                    modifier = Modifier.size(20.dp),
                )
            }
        }
        // `border-b border-border` on the page's own header.
        Rule()
    }
}

// ---------------------------------------------------------------------------
// The writer layout — writer-profile.tsx
// ---------------------------------------------------------------------------

@Composable
private fun WriterHeader(
    profile: PublicProfileDto,
    following: Boolean,
    friendStatus: String,
    isSelf: Boolean,
    busy: Boolean,
    error: String?,
    onFollow: () -> Unit,
    onFriend: () -> Unit,
    onDeclineFriend: () -> Unit,
    onMessage: () -> Unit,
    onEditPhoto: () -> Unit,
    onEditBio: () -> Unit,
    onEditLocation: () -> Unit,
    onBadge: () -> Unit,
    onMembership: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // A visitor's frame puts the two stats beside the photo; the owner's
        // drops them below the bio as a card. That is a placement difference
        // in ONE block, not two blocks — the same two numbers either way.
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Avatar(profile, isSelf, onEditPhoto)
            if (!isSelf) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Stat(profile.posts.size, "Articles", ProfileTags.ARTICLES, Modifier.weight(1f))
                    Box(Modifier.width(1.dp).height(24.dp).background(BookweenPalette.border))
                    Stat(profile.followers, "Followers", ProfileTags.FOLLOWERS, Modifier.weight(1f))
                }
            }
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            BookweenLabel(
                profile.name, 22, BookweenPalette.text, FontWeight.W700,
                modifier = Modifier.weight(1f, fill = false).testTag(ProfileTags.NAME),
                lineHeight = 30, maxLines = 1,
            )
            // Only a writer has one. A reader's badge is null and this draws
            // nothing rather than an empty circle.
            profile.badge?.let { badge ->
                WriterBadge(
                    badge.slug,
                    size = 18.dp,
                    modifier = Modifier.clickable(onClick = onBadge).testTag(ProfileTags.BADGE),
                )
            }
        }

        PlaceAndPresence(profile, isSelf, onEditLocation)
        Bio(profile.bio, isSelf, onEditBio)

        if (!isSelf) {
            Actions(
                friendStatus = friendStatus,
                busy = busy,
                // Follow reaches a WRITER; the server refuses it for a reader
                // with "Only writers can be followed".
                follow = { rowModifier -> FollowButton(following, busy, onFollow, rowModifier) },
                // A writer keeps existing friendships and may accept a
                // pending request, but cannot receive new ones — so the
                // button appears only where it can actually work.
                showFriend = friendStatus != "none",
                messageAccent = false,
                onFriend = onFriend,
                onDeclineFriend = onDeclineFriend,
                onMessage = onMessage,
            )
        } else {
            // The owner's own stats, as their frame draws them: one card,
            // full width, under the bio.
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(BookweenPalette.card)
                    .padding(vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Stat(profile.posts.size, "Articles", ProfileTags.ARTICLES, Modifier.weight(1f))
                Stat(profile.followers, "Followers", ProfileTags.FOLLOWERS, Modifier.weight(1f))
            }
        }

        ErrorLine(error)
        MembershipCard(profile, isSelf, busy, onMembership)
    }
}

/**
 * The membership card.
 *
 * A writer sees their own always — it is how they reach their price. A
 * visitor sees it only when there is something to act on: the writer has
 * membership turned on, or the visitor already holds one.
 */
@Composable
private fun MembershipCard(
    profile: PublicProfileDto,
    isSelf: Boolean,
    busy: Boolean,
    onClick: () -> Unit,
) {
    val member = profile.viewerMembership != "none"
    if (!isSelf && profile.membershipPriceUsdCents == null && !member) return

    val price = profile.membershipPriceUsdCents
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(BookweenPalette.card)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(12.dp))
            .padding(horizontal = 16.dp, vertical = 14.dp)
            .testTag(ProfileTags.MEMBERSHIP),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(
                    painter = painterResource(BookweenIcons.crown),
                    contentDescription = null,
                    tint = BookweenPalette.accent,
                    modifier = Modifier.size(18.dp),
                )
                BookweenLabel(
                    when {
                        isSelf && price != null -> "Membership Active"
                        isSelf -> "Membership Off"
                        profile.viewerMembership == "active" -> "Membership Active"
                        profile.viewerMembership == "canceled" -> "Membership Canceled"
                        else -> "Become a Member"
                    },
                    14, BookweenPalette.text, FontWeight.W700, maxLines = 1,
                )
            }
            BookweenLabel(
                when {
                    isSelf && price != null -> "Tap to change your price or turn membership off"
                    isSelf -> "Tap to set a monthly price for your readers"
                    profile.viewerMembership == "active" ->
                        "You support this writer — tap Manage to see or cancel it"

                    profile.viewerMembership == "canceled" ->
                        "Canceled — you keep access until the paid period ends"

                    else -> "Unlock exclusive articles by this writer"
                },
                12, BookweenPalette.textMuted, lineHeight = 16,
                modifier = Modifier.padding(top = 6.dp),
            )
        }

        // The card's own button. A visitor whose site has no payment provider
        // configured gets a button that cannot work, so the site disables it
        // and says why — rather than taking the tap and failing later.
        val actionable = isSelf || member || profile.checkoutAvailable
        Column(horizontalAlignment = Alignment.End) {
            Pill(
                label = when {
                    isSelf && price != null -> Money.usd(price) + "/mo"
                    isSelf -> "Set up"
                    member -> "Manage"
                    else -> "Join " + Money.usd(price ?: 0) + "/mo"
                },
                filled = !member,
                enabled = actionable && !busy,
                onClick = onClick,
                tag = ProfileTags.MEMBERSHIP_ACTION,
            )
            if (!actionable) {
                BookweenLabel(
                    "Memberships open soon",
                    10, BookweenPalette.textMuted,
                    modifier = Modifier.padding(top = 4.dp),
                )
            }
        }
    }
}

/**
 * The five tabs, then the line under them.
 *
 * Not a scrolling strip: the site lays them out across the width and lets a
 * long staff-renamed Services label truncate, so all five are always
 * reachable. The indicator is the label's own width — a fixed pill centred
 * under words of every length points at the middle of a tab rather than
 * marking it.
 */
@Composable
private fun Tabs(active: WriterTab, servicesLabel: String, onTab: (WriterTab) -> Unit) {
    Column(modifier = Modifier.fillMaxWidth().padding(top = 24.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            // Intrinsic widths with the space between them, not five equal
            // columns: equal columns make the visible GAPS unequal, so
            // "Member-only" fills its share while "About" leaves air on both
            // sides and the row reads as badly spaced even though the maths
            // is even.
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Bottom,
        ) {
            for (entry in WriterTab.entries) {
                // The Services tab is called whatever the writer's category
                // calls it — "Books", "Portfolio", or an admin's own word.
                val label = if (entry == WriterTab.SERVICES) servicesLabel else entry.label
                val selected = entry == active
                val indicator = BookweenPalette.accent
                BookweenLabel(
                    label, 11,
                    if (selected) BookweenPalette.accent else BookweenPalette.textMuted,
                    if (selected) FontWeight.W700 else FontWeight.W600,
                    maxLines = 1,
                    modifier = Modifier
                        .clickable { onTab(entry) }
                        // Only the renameable tab is capped: it shrinks and
                        // truncates rather than pushing another label off the
                        // screen, which is what the site's `min-w-0 truncate`
                        // does to it.
                        .then(
                            if (entry == WriterTab.SERVICES) Modifier.widthIn(max = 96.dp)
                            else Modifier,
                        )
                        .padding(bottom = 8.dp)
                        // The indicator is the LABEL's own width. A fixed
                        // pill centred under words of every length points at
                        // the middle of a tab rather than marking it.
                        .drawBehind {
                            if (!selected) return@drawBehind
                            val thickness = 2.dp.toPx()
                            drawRoundRect(
                                color = indicator,
                                topLeft = Offset(0f, size.height - thickness),
                                size = Size(size.width, thickness),
                                cornerRadius = CornerRadius(thickness / 2),
                            )
                        }
                        .testTag(ProfileTags.tab(entry.name)),
                )
            }
        }
        Rule()
    }
}

/**
 * The Series shelf — the writer's playlists, as a reader sees them.
 *
 * Creating, renaming, reordering and deleting all live at /series, a screen
 * this app does not have, so the owner's two ways in open the site. Nothing
 * a VISITOR does on this shelf leaves the app except opening a series, which
 * has no public API of its own either.
 */
@Composable
private fun SeriesShelf(
    series: List<SeriesSummaryDto>,
    isSelf: Boolean,
    onOpen: (SeriesSummaryDto) -> Unit,
    onManage: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        if (series.isEmpty()) {
            EmptyTab("No series yet.")
            if (isSelf) {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Pill(
                        "Create a series", filled = true, enabled = true,
                        onClick = onManage, tag = ProfileTags.SERIES_MANAGE,
                    )
                }
            }
            return@Column
        }
        Grid(series) { item ->
            Column(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(BookweenPalette.surface)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(12.dp))
                    .clickable { onOpen(item) }
                    .testTag(ProfileTags.series(item.id)),
            ) {
                Box {
                    Thumbnail(item.coverImageUrl, BookweenIcons.openBook, 16f / 9f)
                    // Playlist-style episode count on the thumbnail.
                    BookweenLabel(
                        if (item.articleCount == 1) "1 article" else "${item.articleCount} articles",
                        11, Color.White, FontWeight.W600,
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(8.dp)
                            .clip(RoundedCornerShape(percent = 50))
                            .background(Color.Black.copy(alpha = 0.7f))
                            .padding(horizontal = 8.dp, vertical = 2.dp),
                    )
                }
                Column(modifier = Modifier.padding(12.dp)) {
                    BookweenLabel(
                        item.title, 14, BookweenPalette.text, FontWeight.W600,
                        lineHeight = 20, maxLines = 2,
                    )
                    BookweenLabel(
                        // A private series is the writer's own shelf, and is
                        // only ever sent to them; saying so is how they know
                        // a reader cannot see it.
                        if (item.visibility == "private") "Private · only you" else "View full series",
                        11, BookweenPalette.textMuted,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
            }
        }
        if (isSelf) {
            BookweenLabel(
                "Manage series ›", 12, BookweenPalette.accent, FontWeight.W600,
                modifier = Modifier.clickable(onClick = onManage).testTag(ProfileTags.SERIES_MANAGE),
            )
        }
    }
}

/**
 * Books / Portfolio / Services — the writer's own curated outbound links.
 *
 * Every card leaves the app, because every card is an outbound link on the
 * site too. Adding one needs a cover upload this app has no screen for, so
 * the owner's add tile opens the site; the shelf itself is drawn here.
 */
@Composable
private fun ServicesShelf(
    items: List<ServiceItemDto>,
    label: String,
    isSelf: Boolean,
    onOpen: (ServiceItemDto) -> Unit,
    onAdd: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        if (isSelf) {
            BookweenLabel("${items.size}/$MAX_WRITER_SERVICES items", 12, BookweenPalette.textMuted)
            if (items.size < MAX_WRITER_SERVICES) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .border(1.dp, BookweenPalette.border, RoundedCornerShape(12.dp))
                        .clickable(onClick = onAdd)
                        .padding(horizontal = 24.dp, vertical = 32.dp)
                        .testTag(ProfileTags.SERVICE_ADD),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .border(1.dp, BookweenPalette.accent, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        BookweenLabel("+", 18, BookweenPalette.accent, FontWeight.W600)
                    }
                    BookweenLabel(addServiceLabel(label), 14, BookweenPalette.text, FontWeight.W700)
                    BookweenLabel(
                        "Add a cover photo, a title, and the link visitors should open.",
                        12, BookweenPalette.textMuted, align = TextAlign.Center, lineHeight = 17,
                    )
                }
            }
        }

        if (items.isEmpty()) {
            if (!isSelf) EmptyTab("No ${label.lowercase()} listed yet.")
            return@Column
        }

        Grid(items) { item ->
            Column(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(BookweenPalette.surface)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(12.dp))
                    .clickable { onOpen(item) }
                    .testTag(ProfileTags.service(item.id)),
            ) {
                // Book covers are portrait — the Books tab draws 2:3 cards,
                // the bookstore convention; Portfolio and Services keep the
                // site's 16:9 thumbnails.
                Thumbnail(
                    item.coverImageUrl,
                    BookweenIcons.image,
                    if (label == "Books") 2f / 3f else 16f / 9f,
                )
                Column(modifier = Modifier.padding(12.dp)) {
                    BookweenLabel(
                        item.title, 14, BookweenPalette.text, FontWeight.W600,
                        lineHeight = 20, maxLines = 2,
                    )
                    Row(
                        modifier = Modifier
                            .padding(top = 8.dp)
                            .clip(RoundedCornerShape(percent = 50))
                            .background(BookweenPalette.messageInput)
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Icon(
                            painter = painterResource(BookweenIcons.link),
                            contentDescription = null,
                            tint = BookweenPalette.accent,
                            modifier = Modifier.size(12.dp),
                        )
                        BookweenLabel(
                            hostnameOf(item.url), 11, BookweenPalette.textMuted, maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}

/**
 * About: the writer's long-form `about`, then their location.
 *
 * `about` is up to 3000 characters written in Settings, unlike the one-line
 * bio in the header — so it keeps its own paragraph breaks. With none
 * written the page falls back to the bio, and says so quietly: the fallback
 * is muted where a real `about` is body text.
 */
@Composable
private fun AboutShelf(profile: PublicProfileDto) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Column {
            SectionHeading("About")
            BookweenLabel(
                profile.about.ifBlank {
                    profile.bio.ifBlank { "This writer hasn't written an about yet." }
                },
                14,
                if (profile.about.isNotBlank()) BookweenPalette.body else BookweenPalette.textMuted,
                lineHeight = 21,
                modifier = Modifier.padding(top = 4.dp).testTag(ProfileTags.ABOUT),
            )
        }
        Column {
            SectionHeading("Location")
            BookweenLabel(
                profile.location?.takeIf { it.isNotBlank() } ?: "No location set.",
                14, BookweenPalette.body, lineHeight = 21,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }
}

// ---------------------------------------------------------------------------
// The reader layout — reader-profile.tsx
// ---------------------------------------------------------------------------

@Composable
private fun ReaderHeader(
    profile: PublicProfileDto,
    friendStatus: String,
    isSelf: Boolean,
    busy: Boolean,
    error: String?,
    onFriend: () -> Unit,
    onDeclineFriend: () -> Unit,
    onMessage: () -> Unit,
    onEditPhoto: () -> Unit,
    onEditBio: () -> Unit,
    onEditLocation: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Avatar(profile, isSelf, onEditPhoto)
        BookweenLabel(
            profile.name, 22, BookweenPalette.text, FontWeight.W700,
            lineHeight = 30, modifier = Modifier.testTag(ProfileTags.NAME),
        )
        PlaceAndPresence(profile, isSelf, onEditLocation)
        Bio(profile.bio, isSelf, onEditBio)

        // Anyone may send a READER a friend request — the blocked direction is
        // requests to writers. There is no Follow here at all: the server
        // refuses it with "Only writers can be followed", so offering the
        // button would be offering a refusal. And no follower count: the
        // reader's page does not have one.
        if (!isSelf) {
            Actions(
                friendStatus = friendStatus,
                busy = busy,
                follow = null,
                showFriend = true,
                messageAccent = true,
                onFriend = onFriend,
                onDeclineFriend = onDeclineFriend,
                onMessage = onMessage,
            )
        }

        ErrorLine(error)
        ReaderSections(profile, isSelf)
    }
}

/**
 * Interests, and Reading Activity — the two sections a READER's profile is.
 *
 * Both were missing. A reader's profile ended at "Readers don't publish
 * articles", a sentence the page does not have at all; the page draws these
 * to every visitor, because reading activity is deliberately public (the
 * founder's call — the point is letting friends see and compare).
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ReaderSections(profile: PublicProfileDto, isSelf: Boolean) {
    Column(
        modifier = Modifier.fillMaxWidth().testTag(ProfileTags.READER_SECTIONS),
        verticalArrangement = Arrangement.spacedBy(10.dp),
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

// ---------------------------------------------------------------------------
// The pieces both layouts are made of
// ---------------------------------------------------------------------------

/**
 * The photo, with the presence dot the site draws on it.
 *
 * Tap it to change it — your own only. No Edit button: the founder's
 * direction is that you tap the thing you want to change.
 */
@Composable
private fun Avatar(profile: PublicProfileDto, isSelf: Boolean, onEdit: () -> Unit) {
    val online = SiteTime.profileActivity(SiteTime.parse(profile.lastSeenAt)).online
    Box(modifier = Modifier.size(80.dp)) {
        Box(
            modifier = Modifier
                .size(80.dp)
                .clip(CircleShape)
                .background(BookweenPalette.surface)
                .border(2.dp, BookweenPalette.border, CircleShape)
                .then(if (isSelf) Modifier.clickable(onClick = onEdit) else Modifier)
                .then(if (isSelf) Modifier.testTag(ProfileTags.AVATAR) else Modifier),
            contentAlignment = Alignment.Center,
        ) {
            if (profile.image != null) {
                AsyncImage(
                    model = profile.image,
                    contentDescription = profile.name,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.size(80.dp).clip(CircleShape),
                )
            } else {
                BookweenLabel(initialsOf(profile.name), 28, BookweenPalette.textMuted, FontWeight.W600)
            }
        }
        if (online) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(6.dp)
                    .size(18.dp)
                    .clip(CircleShape)
                    .background(BookweenPalette.canvas),
                contentAlignment = Alignment.Center,
            ) {
                Box(Modifier.size(12.dp).clip(CircleShape).background(BookweenPalette.online))
            }
        }
    }
}

/**
 * Where they are, and when they were last here.
 *
 * One line on both layouts: a map pin and the place (an edit target on your
 * own profile, absent on anyone else's when they have set none), then the
 * presence reading. The divider between them is drawn only when there is
 * something on its left, which is the site's own condition.
 */
@Composable
private fun PlaceAndPresence(profile: PublicProfileDto, isSelf: Boolean, onEdit: () -> Unit) {
    val place = profile.location?.takeIf { it.isNotBlank() }
    val presence = SiteTime.profileActivity(SiteTime.parse(profile.lastSeenAt))
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (place != null || isSelf) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                modifier = if (isSelf) {
                    Modifier.clickable(onClick = onEdit).testTag(ProfileTags.LOCATION)
                } else {
                    Modifier
                },
            ) {
                Icon(
                    painter = painterResource(BookweenIcons.mapPin),
                    contentDescription = null,
                    tint = BookweenPalette.textMuted,
                    modifier = Modifier.size(12.dp),
                )
                BookweenLabel(
                    place ?: "Add location", 13, BookweenPalette.textMuted,
                    italic = place == null, maxLines = 1,
                )
            }
            Box(Modifier.width(1.dp).height(12.dp).background(BookweenPalette.border))
        }
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Box(
                Modifier.size(6.dp).clip(CircleShape).background(
                    if (presence.online) BookweenPalette.online else BookweenPalette.textMuted,
                ),
            )
            BookweenLabel(
                presence.text, 13,
                if (presence.online) BookweenPalette.online else BookweenPalette.textMuted,
                FontWeight.W500,
                modifier = Modifier.testTag(ProfileTags.ACTIVITY),
            )
        }
    }
}

/**
 * The bio, and the tap that edits it when the bio is yours.
 *
 * A visitor reading a profile with no bio is told so — the page prints "No
 * bio yet." rather than closing the gap, which is what says the person has
 * not written one instead of leaving a reader wondering what is missing.
 */
@Composable
private fun Bio(bio: String, isSelf: Boolean, onEdit: () -> Unit) {
    BookweenLabel(
        if (isSelf) bio.ifBlank { "Add a bio" } else bio.ifBlank { "No bio yet." },
        14,
        if (isSelf && bio.isBlank()) BookweenPalette.textMuted else BookweenPalette.body,
        lineHeight = 21,
        italic = isSelf && bio.isBlank(),
        modifier = Modifier
            .fillMaxWidth()
            .then(if (isSelf) Modifier.clickable(onClick = onEdit).testTag(ProfileTags.BIO) else Modifier),
    )
}

/**
 * The visitor's actions, as a row of equal halves.
 *
 * Which ones appear is decided by the TARGET's role: Follow reaches a
 * writer, Add Friend reaches a reader, and the server refuses the other way
 * round. Your own profile has none of them — it edits itself in place.
 */
@Composable
private fun Actions(
    friendStatus: String,
    busy: Boolean,
    follow: (@Composable (Modifier) -> Unit)?,
    showFriend: Boolean,
    messageAccent: Boolean,
    onFriend: () -> Unit,
    onDeclineFriend: () -> Unit,
    onMessage: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.Top,
    ) {
        follow?.invoke(Modifier.weight(1f))
        if (showFriend) {
            Column(
                modifier = Modifier.weight(1f),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Pill(
                    label = friendLabel(friendStatus),
                    // An offer and an answer are accent; a relationship you
                    // already have, and a request you have already sent, are
                    // the quiet outline — they undo rather than ask.
                    filled = friendStatus !in setOf("friends", "pending-sent"),
                    enabled = !busy,
                    onClick = onFriend,
                    tag = ProfileTags.FRIEND,
                    modifier = Modifier.fillMaxWidth(),
                )
                // A request pointing AT you has two answers, and the site
                // gives both: accept above, decline as a quiet link under it.
                if (friendStatus == "pending-received") {
                    BookweenLabel(
                        "Decline", 11, BookweenPalette.textMuted,
                        modifier = Modifier
                            .padding(top = 4.dp)
                            .clickable(enabled = !busy, onClick = onDeclineFriend)
                            .testTag(ProfileTags.DECLINE),
                    )
                }
            }
        }
        Pill(
            label = "Message",
            filled = messageAccent,
            enabled = !busy,
            onClick = onMessage,
            tag = ProfileTags.MESSAGE,
            modifier = Modifier.weight(1f),
        )
    }
}

/**
 * Follow, or stop.
 *
 * Pessimistic, like the site: the label changes on a 2xx and not before.
 * Optimism here would show "Following" for a call the server refused, and the
 * refusals are real — you cannot follow yourself, and a reader cannot be
 * followed at all.
 *
 * A quiet card-coloured pill rather than an accent one, which is the writer
 * profile's own `variant="profile"`: the accent belongs to the feed's call to
 * action, not to one of a pair of equal buttons.
 */
@Composable
private fun FollowButton(
    following: Boolean,
    busy: Boolean,
    onFollow: () -> Unit,
    modifier: Modifier,
) {
    Box(
        modifier = modifier
            .height(40.dp)
            .clip(RoundedCornerShape(percent = 50))
            .background(if (following) BookweenPalette.surface else BookweenPalette.card)
            .then(
                if (following) {
                    Modifier.border(
                        1.dp,
                        BookweenPalette.textMuted.copy(alpha = 0.3f),
                        RoundedCornerShape(percent = 50),
                    )
                } else {
                    Modifier
                },
            )
            .clickable(enabled = !busy, onClick = onFollow)
            .testTag(ProfileTags.FOLLOW),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            if (following) "Following" else "Follow",
            14, BookweenPalette.text.copy(alpha = if (busy) 0.6f else 1f), FontWeight.W600,
        )
    }
}

/** The pill every other action on this screen is drawn as. */
@Composable
private fun Pill(
    label: String,
    filled: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
    tag: String,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .height(40.dp)
            .clip(RoundedCornerShape(percent = 50))
            .background(if (filled) BookweenPalette.accent else BookweenPalette.surface)
            .then(
                if (filled) {
                    Modifier
                } else {
                    Modifier.border(
                        1.dp,
                        BookweenPalette.textMuted.copy(alpha = 0.3f),
                        RoundedCornerShape(percent = 50),
                    )
                },
            )
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 14.dp)
            .testTag(tag),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            label,
            13,
            (if (filled) BookweenPalette.accentContrast else BookweenPalette.text)
                .copy(alpha = if (enabled) 1f else 0.6f),
            FontWeight.W600,
            maxLines = 1,
        )
    }
}

/** One of the writer's two public numbers. */
@Composable
private fun Stat(value: Int, label: String, tag: String, modifier: Modifier = Modifier) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = modifier.testTag(tag),
    ) {
        BookweenLabel(compactCount(value), 18, BookweenPalette.text, FontWeight.W700)
        BookweenLabel(label, 12, BookweenPalette.textMuted, modifier = Modifier.padding(top = 4.dp))
    }
}

/**
 * `formatCompactCount` — 1200 followers is "1.2K" on the site, not "1,200".
 *
 * Never localised, for the same reason none of `SiteTime` is: a Bengali phone
 * would otherwise print "১.২K" beside an English "Followers".
 */
internal fun compactCount(value: Int): String = when {
    value >= 1_000_000 -> oneDecimal(value / 1_000_000.0) + "M"
    value >= 1_000 -> oneDecimal(value / 1_000.0) + "K"
    else -> value.toString()
}

/** `toFixed(1).replace(/\.0$/, "")` — 1.0 is "1", 1.2 stays "1.2". */
private fun oneDecimal(value: Double): String =
    String.format(java.util.Locale.US, "%.1f", value).removeSuffix(".0")

/** The site's own `py-10 text-center` empty tab. */
@Composable
private fun EmptyTab(text: String) {
    BookweenLabel(
        text, 14, BookweenPalette.textMuted, align = TextAlign.Center,
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 40.dp)
            .testTag(ProfileTags.EMPTY),
    )
}

@Composable
private fun ErrorLine(text: String?) {
    text?.let {
        BookweenLabel(
            it, 12, BookweenPalette.error,
            modifier = Modifier.fillMaxWidth().testTag(ProfileTags.ERROR),
        )
    }
}

/** A hairline the full width of the screen. */
@Composable
private fun Rule() {
    Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
}

/** Two columns of cards — the shelf layout both the site's grid tabs use. */
@Composable
private fun <T> Grid(items: List<T>, card: @Composable (T) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        for (row in items.chunked(2)) {
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                for (item in row) {
                    Box(modifier = Modifier.weight(1f)) { card(item) }
                }
                // A lone card on the last row keeps its own width rather than
                // stretching across both columns.
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

/** A card's cover, or the icon the site draws in its place. */
@Composable
private fun Thumbnail(url: String?, placeholder: Int, ratio: Float) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .aspectRatio(ratio)
            .background(BookweenPalette.messageInput),
        contentAlignment = Alignment.Center,
    ) {
        if (url != null) {
            AsyncImage(
                model = url,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        } else {
            Icon(
                painter = painterResource(placeholder),
                contentDescription = null,
                tint = BookweenPalette.textMuted,
                modifier = Modifier.size(24.dp),
            )
        }
    }
}

@Composable
private fun SectionHeading(text: String) {
    BookweenLabel(text.uppercase(), 12, BookweenPalette.textMuted, FontWeight.W600)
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
 * Four states and four labels, in the site's own words: they ask for
 * different things — one is an offer, one is a withdrawal, one is an answer
 * to someone else, and one is a relationship you already have.
 */
internal fun friendLabel(status: String): String = when (status) {
    "friends" -> "Friends"
    "pending-sent" -> "Request Sent"
    "pending-received" -> "Accept Request"
    else -> "Add Friend"
}

/** `MAX_WRITER_SERVICES` — the site's own cap on the curated list. */
internal const val MAX_WRITER_SERVICES = 12

/**
 * `addServiceLabel` — the add tile follows the RESOLVED tab label, and a
 * category an admin renamed gets the neutral "Add Item".
 */
internal fun addServiceLabel(tabLabel: String): String = when (tabLabel) {
    "Books" -> "Add Book"
    "Portfolio" -> "Add Portfolio Item"
    "Services" -> "Add Service"
    else -> "Add Item"
}

/** The host a card's link goes to, without a "www." nobody reads. */
internal fun hostnameOf(url: String): String =
    runCatching { java.net.URI(url).host.orEmpty().removePrefix("www.") }.getOrDefault("")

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
        Column(modifier = Modifier.padding(vertical = 4.dp)) {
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
