package com.bookween.feature.write

import com.bookween.core.model.EditorBlock
import com.bookween.core.network.SaveDraftResult
import com.bookween.core.network.WriteSource
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * The keys one save will send — and only those.
 *
 * The draft endpoint is a PARTIAL update, and its own comment records the
 * 2026-08-28 bug that made it one: a screen that sent every field blanked what
 * another screen had written, and a writer who set a category after typing got
 * their article back empty. `null` here means "not in the body at all", never
 * "clear it". Clearing is [clearCover], which is the only clear this editor
 * performs.
 */
data class DraftPatch(
    val title: String? = null,
    val blocks: List<EditorBlock>? = null,
    val primaryCategory: String? = null,
    val topicTags: List<String>? = null,
    val language: String? = null,
    val visibility: String? = null,
    val coverImageUrl: String? = null,
    val coverImageCredit: String? = null,
    val coverImageAlt: String? = null,
    val seriesId: String? = null,
    val keywords: List<String>? = null,
    val clearCover: Boolean = false,
    val clearSeries: Boolean = false,
) {
    val isEmpty: Boolean
        get() = title == null && blocks == null && primaryCategory == null && topicTags == null &&
            language == null && visibility == null && coverImageUrl == null &&
            coverImageCredit == null && coverImageAlt == null && seriesId == null &&
            keywords == null && !clearCover && !clearSeries

    /** [later] wins field by field, so three keystrokes coalesce into one body. */
    fun merge(later: DraftPatch) = DraftPatch(
        title = later.title ?: title,
        blocks = later.blocks ?: blocks,
        primaryCategory = later.primaryCategory ?: primaryCategory,
        topicTags = later.topicTags ?: topicTags,
        language = later.language ?: language,
        visibility = later.visibility ?: visibility,
        // A cover set after a clear cancels the clear, and a clear after a set
        // drops the set. Merging them the other way would send a url and a
        // null for the same key in one body.
        coverImageUrl = if (later.clearCover) null else later.coverImageUrl ?: coverImageUrl,
        coverImageCredit = if (later.clearCover) null else later.coverImageCredit ?: coverImageCredit,
        coverImageAlt = if (later.clearCover) null else later.coverImageAlt ?: coverImageAlt,
        clearCover = if (later.coverImageUrl != null) false else later.clearCover || clearCover,
        // Series merges the same way a cover does, for the same reason: a
        // picked series after a "No series" cancels the clear, and the other
        // way round drops the pick.
        seriesId = if (later.clearSeries) null else later.seriesId ?: seriesId,
        clearSeries = if (later.seriesId != null) false else later.clearSeries || clearSeries,
        keywords = later.keywords ?: keywords,
    )
}

/** What the dot and the word beside "Draft" are saying. */
sealed interface SaveStatus {
    data object Saved : SaveStatus
    data object Saving : SaveStatus
    data object Unsaved : SaveStatus

    /**
     * Still unsaved, and this is why.
     *
     * The web has no such state: its autosave is `fetch(...).catch(() => {})`
     * followed by an unconditional `setSaveStatus("saved")`, so a 401, a 403,
     * a 404 or a 429 all read as "Saved" while the writing goes nowhere. That
     * is the one behaviour on this surface deliberately NOT ported. The label
     * still reads "Unsaved", because that is what it is; the dot turns red and
     * the reason is printed, because a writer is entitled to know.
     */
    data class Failed(val message: String) : SaveStatus
}

/** Where a save landed that the screen cannot handle on its own. */
sealed interface SaveOutcome {
    data object Fine : SaveOutcome
    data object SignedOut : SaveOutcome

    /** The writer gate flipped mid-session. It is re-read fresh per request. */
    data class NotWriter(val message: String) : SaveOutcome
}

/**
 * The 2000ms debounce, and the promise that a draft is never lost quietly.
 *
 * Three rules, and the third is the one worth naming:
 *
 * 1. Edits coalesce — the timer restarts on every keystroke.
 * 2. [flush] cancels the timer and saves NOW, and every exit goes through it:
 *    pressing Publish, opening the preview, leaving the screen, the app being
 *    stopped. A debounce that only fires on a timer loses the last two seconds
 *    of an article every time someone closes the app on a thought.
 * 3. A failed save KEEPS its patch. The pending body is only cleared once the
 *    server has said 200, so a save that failed is retried by the next edit
 *    rather than being dropped on the floor.
 */
class DraftAutosave(
    private val scope: CoroutineScope,
    private val source: WriteSource,
    private val draftId: String,
    private val debounceMillis: Long = DEBOUNCE_MILLIS,
    private val retryMillis: Long = RETRY_MILLIS,
    private val onStatus: (SaveStatus) -> Unit,
    private val onOutcome: (SaveOutcome) -> Unit = {},
) {
    private var pending = DraftPatch()
    private var timer: Job? = null
    private var inFlight: Job? = null

    /** How many automatic retries have been spent since the last real edit. */
    private var attempt = 0

    /** True while anything is waiting to reach the server. */
    val hasPendingWork: Boolean get() = !pending.isEmpty || inFlight?.isActive == true

    fun schedule(patch: DraftPatch) {
        if (patch.isEmpty) return
        pending = pending.merge(patch)
        // A new edit is a fresh start: the writer is here, so the backoff has
        // nothing left to protect them from.
        attempt = 0
        onStatus(SaveStatus.Unsaved)
        timer?.cancel()
        timer = scope.launch {
            delay(debounceMillis)
            send()
        }
    }

    /** Saves whatever is pending and waits for it. Safe to call with nothing pending. */
    suspend fun flush() {
        timer?.cancel()
        send()
        inFlight?.join()
    }

    private suspend fun send() {
        if (pending.isEmpty) return
        // One save at a time: two overlapping PUTs of the same row race, and
        // `savedAt` cannot be used to tell which won — the route generates it
        // at response time rather than reading it back from the row.
        inFlight?.join()
        val body = pending
        onStatus(SaveStatus.Saving)
        inFlight = scope.launch {
            val result = source.saveDraft(
                id = draftId,
                title = body.title,
                blocks = body.blocks,
                primaryCategory = body.primaryCategory,
                topicTags = body.topicTags,
                language = body.language,
                visibility = body.visibility,
                coverImageUrl = body.coverImageUrl,
                coverImageCredit = body.coverImageCredit,
                coverImageAlt = body.coverImageAlt,
                seriesId = body.seriesId,
                keywords = body.keywords,
                clearCover = body.clearCover,
                clearSeries = body.clearSeries,
            )
            when (result) {
                is SaveDraftResult.Saved -> {
                    // Only what was sent is cleared. Anything typed while the
                    // request was in flight is still pending and still due.
                    pending = subtract(pending, body)
                    attempt = 0
                    onStatus(if (pending.isEmpty) SaveStatus.Saved else SaveStatus.Unsaved)
                }
                SaveDraftResult.NotAuthenticated -> {
                    onStatus(SaveStatus.Failed(SIGNED_OUT))
                    onOutcome(SaveOutcome.SignedOut)
                }
                is SaveDraftResult.NotAllowed -> {
                    onStatus(SaveStatus.Failed(result.message))
                    onOutcome(SaveOutcome.NotWriter(result.message))
                }
                SaveDraftResult.NotFound -> onStatus(SaveStatus.Failed(NOT_FOUND))
                is SaveDraftResult.RateLimited -> {
                    onStatus(SaveStatus.Failed(rateLimited(result.retryAfterSeconds)))
                    retryLater()
                }
                is SaveDraftResult.Offline -> {
                    onStatus(SaveStatus.Failed(OFFLINE))
                    retryLater()
                }
                is SaveDraftResult.Failed -> {
                    onStatus(SaveStatus.Failed(FAILED))
                    retryLater()
                }
            }
        }
    }

    /**
     * Re-arming on a failure that time might fix — a handful of times, then
     * stopping.
     *
     * The point is the tunnel: a writer who typed a sentence and then went
     * underground gets their words saved when the signal comes back. Five
     * attempts at 5s, 10s, 20s, 40s, 80s covers about two and a half minutes
     * and then gives up ON THE TIMER ONLY. Nothing is lost by stopping — the
     * patch stays pending, so the next keystroke, the next setting changed, or
     * leaving the screen sends it. What stopping avoids is an app that wakes
     * the radio every five seconds for the rest of the afternoon.
     */
    private fun retryLater() {
        if (attempt >= MAX_RETRIES) return
        val backoff = retryMillis shl attempt
        attempt++
        timer?.cancel()
        timer = scope.launch {
            delay(backoff)
            send()
        }
    }

    private fun subtract(pending: DraftPatch, sent: DraftPatch) = DraftPatch(
        title = pending.title.takeIf { it != sent.title },
        blocks = pending.blocks.takeIf { it != sent.blocks },
        primaryCategory = pending.primaryCategory.takeIf { it != sent.primaryCategory },
        topicTags = pending.topicTags.takeIf { it != sent.topicTags },
        language = pending.language.takeIf { it != sent.language },
        visibility = pending.visibility.takeIf { it != sent.visibility },
        coverImageUrl = pending.coverImageUrl.takeIf { it != sent.coverImageUrl },
        coverImageCredit = pending.coverImageCredit.takeIf { it != sent.coverImageCredit },
        coverImageAlt = pending.coverImageAlt.takeIf { it != sent.coverImageAlt },
        seriesId = pending.seriesId.takeIf { it != sent.seriesId },
        keywords = pending.keywords.takeIf { it != sent.keywords },
        clearCover = pending.clearCover && !sent.clearCover,
        clearSeries = pending.clearSeries && !sent.clearSeries,
    )

    companion object {
        const val DEBOUNCE_MILLIS = 2_000L
        const val RETRY_MILLIS = 5_000L
        const val MAX_RETRIES = 5

        const val OFFLINE = "Not saved — you appear to be offline. This will retry."
        const val FAILED = "Not saved — the server refused. This will retry."
        const val NOT_FOUND = "Not saved — this draft is not yours."
        const val SIGNED_OUT = "Not saved — you are signed out."

        fun rateLimited(seconds: Int?): String = when (seconds) {
            null -> "Not saved — too many saves just now. This will retry."
            else -> "Not saved — too many saves just now. Retrying in about ${seconds}s."
        }
    }
}
