package com.bookween.feature.write

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import com.bookween.core.model.PublishIssue
import com.bookween.core.model.PublishRules
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.ApplyResult
import com.bookween.core.network.CategoriesResult
import com.bookween.core.network.DeleteDraftResult
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.DocumentResult
import com.bookween.core.network.DraftResult
import com.bookween.core.network.CreateSeriesResult
import com.bookween.core.network.DraftSummaryDto
import com.bookween.core.network.ImageUploadResult
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.PublishResult
import com.bookween.core.network.SeriesListResult
import com.bookween.core.network.SeriesOptionDto
import com.bookween.core.network.TaxonomyResult
import com.bookween.core.network.Uploads
import com.bookween.core.network.VerificationDocuments
import com.bookween.core.network.VerificationSource
import com.bookween.core.network.WriteSource
import com.bookween.core.network.WriterGate
import kotlinx.coroutines.launch

/**
 * The editor at `/write/{id}`.
 *
 * The id arrives already minted — either from a press of Write (a fresh
 * UUIDv7 nobody has seen) or from the drafts list. No row exists for a fresh
 * one until the first autosave upserts it, which is why a 404 from the draft
 * read opens a BLANK editor rather than an error: that is the normal state of
 * a brand-new article.
 */
@Composable
fun WriteEditorRoute(
    draftId: String,
    write: WriteSource,
    discovery: DiscoverySource,
    profiles: ProfileSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onPublish: (String) -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNotWriter: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var doc by remember(draftId) { mutableStateOf(EditorDoc()) }
    var status by remember(draftId) { mutableStateOf<SaveStatus>(SaveStatus.Saved) }
    var toast by remember(draftId) { mutableStateOf<String?>(null) }
    var categories by remember { mutableStateOf(emptyList<TaxonomyEntryDto>()) }
    var topics by remember { mutableStateOf(emptyList<TaxonomyEntryDto>()) }
    var insertAt by remember { mutableStateOf<Int?>(null) }
    var seriesOptions by remember { mutableStateOf(emptyList<SeriesOptionDto>()) }
    var creatingSeries by remember { mutableStateOf(false) }
    var seriesError by remember { mutableStateOf<String?>(null) }
    // Whether member-only may be offered at all — the site reads the writer's
    // own membership price for exactly this and disables the option WITH the
    // reason when it is off. Assumed off until the profile answers: offering
    // a visibility publishing will refuse is the mistake worth avoiding.
    var canPublishMembersOnly by remember { mutableStateOf(false) }

    val autosave = remember(draftId) {
        DraftAutosave(
            scope = scope,
            source = write,
            draftId = draftId,
            onStatus = { status = it },
            onOutcome = { outcome ->
                when (outcome) {
                    SaveOutcome.SignedOut -> onSignedOut()
                    // The writer gate is re-read fresh on every request and
                    // can flip between two keystrokes, so a 403 here is the
                    // verification wall arriving mid-session — not a generic
                    // error to retry.
                    is SaveOutcome.NotWriter -> onNotWriter()
                    SaveOutcome.Fine -> Unit
                }
            },
        )
    }

    LaunchedEffect(draftId) {
        when (val result = write.draft(draftId)) {
            is DraftResult.Found -> doc = EditorDoc.from(result.draft)
            // A fresh id. Nothing to load, and nothing wrong.
            DraftResult.NotFound -> Unit
            DraftResult.NotAuthenticated -> onSignedOut()
            is DraftResult.NotAllowed -> onNotWriter()
            else -> Unit
        }
        (discovery.taxonomy() as? TaxonomyResult.Found)?.let {
            categories = it.taxonomy.categories
            topics = it.taxonomy.topics
        }
        // An empty shelf is a real answer and draws a picker with "No series"
        // and "+ New series" in it, which is what the site draws for a writer
        // with none. A refusal leaves the list empty rather than inventing one.
        (write.series() as? SeriesListResult.Found)?.let { seriesOptions = it.series }
        (profiles.profile() as? ProfileResult.Found)?.let {
            canPublishMembersOnly = it.profile.membershipPriceUsdCents != null
        }
    }

    // Every exit flushes. ON_STOP covers the home button, the recents switcher
    // and a call arriving; the back arrow and Publish flush explicitly below.
    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner, autosave) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_STOP) scope.launch { autosave.flush() }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        val target = insertAt
        insertAt = null
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            when (val result = uploadImage(context, write, draftId, doc.title, uri)) {
                is ImageUploadResult.Uploaded -> {
                    val next = if (target == null) {
                        doc.copy(coverImageUrl = result.url)
                    } else {
                        val image = EditorBlock(doc.nextBlockId(), BlockKind.IMAGE, src = result.url)
                        doc.copy(
                            blocks = doc.blocks.toMutableList().also { it.add(target + 1, image) },
                        )
                    }
                    autosave.schedule(patchBetween(doc, next))
                    doc = next
                }
                is ImageUploadResult.Refused -> toast = result.message
                is ImageUploadResult.Offline -> toast = Uploads.UPLOAD_FAILED
                is ImageUploadResult.Failed -> toast = Uploads.UPLOAD_FAILED
                ImageUploadResult.NotAuthenticated -> onSignedOut()
            }
        }
    }

    EditorScreen(
        doc = doc,
        status = status,
        modifier = modifier,
        categories = categories,
        topics = topics,
        seriesOptions = seriesOptions,
        canPublishMembersOnly = canPublishMembersOnly,
        creatingSeries = creatingSeries,
        seriesError = seriesError,
        toast = toast,
        onChange = { next ->
            autosave.schedule(patchBetween(doc, next))
            doc = next
            toast = null
        },
        onBack = {
            scope.launch {
                autosave.flush()
                onBack()
            }
        },
        onPublish = {
            // The site flushes the pending save first and THEN navigates, so
            // the publish screen reads a row that already has the last
            // sentence in it.
            scope.launch {
                autosave.flush()
                onPublish(draftId)
            }
        },
        onInsertImage = { index ->
            insertAt = index
            picker.launch("image/*")
        },
        onPickCover = {
            insertAt = null
            picker.launch("image/*")
        },
        onCreateSeries = { title ->
            if (!creatingSeries) {
                creatingSeries = true
                seriesError = null
                scope.launch {
                    when (val result = write.createSeries(title)) {
                        is CreateSeriesResult.Created -> {
                            // Newest first, the order the site's picker lists
                            // them in, and selected — creating a series from
                            // inside an article is how you say the article
                            // belongs to it.
                            seriesOptions = listOf(result.series) + seriesOptions
                            val next = doc.copy(seriesId = result.series.id)
                            autosave.schedule(patchBetween(doc, next))
                            doc = next
                        }
                        is CreateSeriesResult.Refused -> seriesError = result.message
                        CreateSeriesResult.NotAuthenticated -> onSignedOut()
                        is CreateSeriesResult.Offline -> seriesError = SERIES_OFFLINE
                        is CreateSeriesResult.Failed -> seriesError = SERIES_FAILED
                    }
                    creatingSeries = false
                }
            }
        },
    )
}

/** "My Drafts". */
@Composable
fun DraftsRoute(
    write: WriteSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onOpen: (String) -> Unit = {},
    onNewArticle: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var drafts by remember { mutableStateOf(emptyList<DraftSummaryDto>()) }
    var openMenuFor by remember { mutableStateOf<String?>(null) }
    var pendingDelete by remember { mutableStateOf<DraftSummaryDto?>(null) }
    var deleting by remember { mutableStateOf(false) }
    var deleteError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) { drafts = write.drafts() }

    DraftsScreen(
        drafts = drafts,
        modifier = modifier,
        openMenuFor = openMenuFor,
        pendingDelete = pendingDelete,
        deleting = deleting,
        deleteError = deleteError,
        onBack = onBack,
        onOpen = { onOpen(it.id) },
        onMenu = { openMenuFor = it },
        onAskDelete = {
            openMenuFor = null
            deleteError = null
            pendingDelete = it
        },
        onCancelDelete = { pendingDelete = null },
        onConfirmDelete = {
            val target = pendingDelete ?: return@DraftsScreen
            deleting = true
            deleteError = null
            scope.launch {
                when (val result = write.deleteDraft(target.id)) {
                    DeleteDraftResult.Deleted -> {
                        drafts = drafts.filterNot { it.id == target.id }
                        pendingDelete = null
                    }
                    // The sheet stays open and says what the server said. A
                    // draft that failed to delete is still there, and closing
                    // the sheet would suggest otherwise.
                    is DeleteDraftResult.Refused -> deleteError = result.message
                    DeleteDraftResult.NotAuthenticated -> deleteError = DraftAutosave.SIGNED_OUT
                    is DeleteDraftResult.Offline -> deleteError = DELETE_OFFLINE
                    is DeleteDraftResult.Failed -> deleteError = DELETE_FAILED
                }
                deleting = false
            }
        },
        onNewArticle = onNewArticle,
    )
}

/**
 * The publish flow.
 *
 * It reads the draft again rather than being handed the editor's copy: the
 * site's publish page queries the row directly, and a screen that publishes
 * what the previous screen believed rather than what the server holds would
 * refuse or allow on the wrong evidence.
 */
@Composable
fun PublishRoute(
    draftId: String,
    write: WriteSource,
    discovery: DiscoverySource,
    modifier: Modifier = Modifier,
    siteUrl: String = "https://bookween.com",
    onBack: () -> Unit = {},
    onEditor: () -> Unit = {},
    onPreview: () -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNotWriter: () -> Unit = {},
    onOpenArticle: (String) -> Unit = {},
    onWriteAnother: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var doc by remember(draftId) { mutableStateOf(EditorDoc()) }
    var step by remember(draftId) { mutableStateOf(PublishStep.SETTINGS) }
    var categories by remember { mutableStateOf(emptyList<TaxonomyEntryDto>()) }
    var topics by remember { mutableStateOf(emptyList<TaxonomyEntryDto>()) }
    var seriesOptions by remember { mutableStateOf(emptyList<SeriesOptionDto>()) }
    var saving by remember { mutableStateOf(false) }
    var publishing by remember { mutableStateOf(false) }
    var serverIssues by remember { mutableStateOf<List<PublishIssue>?>(null) }
    var serverError by remember { mutableStateOf<String?>(null) }
    var publishedSlug by remember { mutableStateOf<String?>(null) }

    val autosave = remember(draftId) {
        DraftAutosave(
            scope = scope,
            source = write,
            draftId = draftId,
            // Nothing on this screen is typed for long, so it saves quickly.
            debounceMillis = 400,
            onStatus = { saving = it == SaveStatus.Saving },
            onOutcome = {
                when (it) {
                    SaveOutcome.SignedOut -> onSignedOut()
                    is SaveOutcome.NotWriter -> onNotWriter()
                    SaveOutcome.Fine -> Unit
                }
            },
        )
    }

    LaunchedEffect(draftId) {
        when (val result = write.draft(draftId)) {
            is DraftResult.Found -> doc = EditorDoc.from(result.draft)
            DraftResult.NotAuthenticated -> onSignedOut()
            is DraftResult.NotAllowed -> onNotWriter()
            else -> Unit
        }
        (discovery.taxonomy() as? TaxonomyResult.Found)?.let {
            categories = it.taxonomy.categories
            topics = it.taxonomy.topics
        }
        // Named here as well as in the editor: the row has to say WHICH series
        // the article is in, and an id is not a name.
        (write.series() as? SeriesListResult.Found)?.let { seriesOptions = it.series }
    }

    val issues = serverIssues ?: PublishRules.issues(
        title = doc.title,
        primaryCategory = doc.primaryCategory,
        topicTags = doc.topicTags,
        language = doc.language,
        coverImageUrl = doc.coverImageUrl,
        coverImageAlt = doc.coverImageAlt,
    )

    PublishScreen(
        step = step,
        doc = doc,
        issues = issues,
        modifier = modifier,
        categories = categories,
        topics = topics,
        seriesOptions = seriesOptions,
        saving = saving,
        publishing = publishing,
        serverError = serverError,
        publishedSlug = publishedSlug,
        siteUrl = siteUrl,
        onStep = { step = it },
        onBack = onBack,
        onChange = { next ->
            autosave.schedule(patchBetween(doc, next))
            doc = next
            // A setting just changed, so the server's last refusal is about a
            // draft that no longer exists. Back to the rules the screen can
            // work out for itself until the server speaks again.
            serverIssues = null
            serverError = null
        },
        onEditor = onEditor,
        onPreview = { scope.launch { autosave.flush(); onPreview() } },
        onViewArticle = { publishedSlug?.let(onOpenArticle) },
        onWriteAnother = onWriteAnother,
        onPublish = {
            publishing = true
            serverError = null
            scope.launch {
                // Everything pending goes first. Publishing reads the ROW, so
                // an unsaved category would be refused as a missing one.
                autosave.flush()
                when (val result = write.publish(draftId, doc.visibility)) {
                    is PublishResult.Published -> {
                        publishedSlug = result.slug
                        serverIssues = null
                        step = PublishStep.DONE
                    }
                    is PublishResult.Refused -> {
                        // The server's list, word for word, replacing whatever
                        // this screen worked out on its own.
                        serverIssues = result.issues.map {
                            PublishIssue(it.step, it.title, it.detail)
                        }
                        serverError = result.message.takeIf { result.issues.isEmpty() }
                        step = PublishStep.ISSUES
                    }
                    is PublishResult.NotAllowed -> onNotWriter()
                    PublishResult.NotAuthenticated -> onSignedOut()
                    is PublishResult.Offline -> {
                        serverError = PUBLISH_OFFLINE
                        step = PublishStep.ISSUES
                    }
                    is PublishResult.Failed -> {
                        serverError = PUBLISH_FAILED
                        step = PublishStep.ISSUES
                    }
                }
                publishing = false
            }
        },
    )
}

/** `/write/{id}/preview`. */
@Composable
fun WritePreviewRoute(
    draftId: String,
    write: WriteSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
) {
    var doc by remember(draftId) { mutableStateOf(EditorDoc()) }
    LaunchedEffect(draftId) {
        (write.draft(draftId) as? DraftResult.Found)?.let { doc = EditorDoc.from(it.draft) }
    }
    PreviewScreen(doc = doc, modifier = modifier, onBack = onBack)
}

/**
 * `/verify-author/pending`.
 *
 * The gate has already said "pending" to get here, but the screen asks again
 * rather than being handed the answer: an application decided while the app
 * was open would otherwise leave a writer looking at a waiting-room they have
 * already left. If the answer has changed, this screen steps aside.
 */
@Composable
fun VerificationPendingRoute(
    write: WriteSource,
    modifier: Modifier = Modifier,
    onGoBack: () -> Unit = {},
    onNoLongerPending: () -> Unit = {},
) {
    var gate by remember { mutableStateOf<WriterGate?>(null) }
    LaunchedEffect(Unit) {
        val result = write.gate()
        gate = result
        if (result !is WriterGate.Pending) onNoLongerPending()
    }
    (gate as? WriterGate.Pending)?.let {
        VerificationPendingScreen(
            categoryName = it.categoryName,
            submittedAt = it.submittedAt,
            modifier = modifier,
            onGoBack = onGoBack,
        )
    }
}

/** `/verify-author` — the form behind "Apply Now". */
@Composable
fun VerifyAuthorRoute(
    verification: VerificationSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onSubmitted: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var state by remember { mutableStateOf(ApplyFormState()) }
    var documentIds by remember { mutableStateOf(emptyList<String>()) }

    LaunchedEffect(Unit) {
        state = when (val result = verification.categories()) {
            is CategoriesResult.Found -> state.copy(
                categories = result.categories,
                categoriesLoaded = true,
                // The first category is auto-selected, as on the site — a
                // form whose only required choice starts empty is a form
                // people bounce off.
                selected = state.selected ?: result.categories.firstOrNull()?.slug,
            )
            // The web swallows this and leaves the select reading "Loading
            // categories…" forever. Saying so is the whole difference between
            // a slow screen and a broken one.
            else -> state.copy(categoriesLoaded = true, error = CATEGORIES_FAILED)
        }
    }

    // OpenDocument, not GetContent: the route accepts exactly three types and
    // this contract can be given all three, while GetContent takes one.
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        val name = displayName(context, uri)
        state = state.copy(uploading = true, documentName = name, error = null)
        scope.launch {
            val bytes = readBytes(context, uri)
            state = when {
                bytes == null -> state.copy(uploading = false, documentName = null, error = DOCUMENT_FAILED)
                bytes.size > VerificationDocuments.MAX_BYTES ->
                    state.copy(uploading = false, documentName = null, error = DOCUMENT_TOO_LARGE)
                else -> when (
                    val result = verification.uploadDocument(bytes, name, mimeOf(context, uri))
                ) {
                    is DocumentResult.Uploaded -> {
                        // One document, as the web form keeps: choosing another
                        // replaces it rather than adding to it.
                        documentIds = listOf(result.documentId)
                        state.copy(uploading = false)
                    }
                    is DocumentResult.Refused ->
                        state.copy(uploading = false, documentName = null, error = result.message)
                    DocumentResult.NotAuthenticated -> {
                        onSignedOut()
                        state.copy(uploading = false, documentName = null)
                    }
                    else -> state.copy(uploading = false, documentName = null, error = DOCUMENT_FAILED)
                }
            }
        }
    }

    VerifyAuthorScreen(
        state = state,
        modifier = modifier,
        onBack = onBack,
        onSelect = { state = state.copy(selected = it, expanded = false) },
        onToggleCategories = { state = state.copy(expanded = !state.expanded) },
        onNotes = { state = state.copy(notes = it) },
        onPickDocument = { picker.launch(VerificationDocuments.MIME_TYPES) },
        onSubmit = {
            val category = state.selected ?: return@VerifyAuthorScreen
            if (state.notes.isBlank()) {
                state = state.copy(error = NOTES_REQUIRED)
                return@VerifyAuthorScreen
            }
            state = state.copy(submitting = true, error = null)
            scope.launch {
                state = when (val result = verification.apply(category, state.notes.trim(), documentIds)) {
                    is ApplyResult.Submitted -> {
                        onSubmitted()
                        state.copy(submitting = false)
                    }
                    // 409 "You already have an application under review." is
                    // the most useful sentence this screen can show, so it is
                    // shown rather than replaced.
                    is ApplyResult.Refused -> state.copy(submitting = false, error = result.message)
                    ApplyResult.NotAuthenticated -> {
                        onSignedOut()
                        state.copy(submitting = false)
                    }
                    else -> state.copy(submitting = false, error = SUBMIT_FAILED)
                }
            }
        },
    )
}

private suspend fun uploadImage(
    context: android.content.Context,
    write: WriteSource,
    draftId: String,
    title: String,
    uri: Uri,
): ImageUploadResult {
    val bytes = readBytes(context, uri) ?: return ImageUploadResult.Failed("unreadable")
    return write.uploadImage(
        articleId = draftId,
        title = title,
        bytes = bytes,
        filename = displayName(context, uri),
        mimeType = mimeOf(context, uri),
    )
}

private suspend fun readBytes(context: android.content.Context, uri: Uri): ByteArray? =
    kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
        runCatching {
            context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
        }.getOrNull()
    }

/**
 * The file's name as the picker knows it.
 *
 * `lastPathSegment` is not it — a SAF uri's last segment is an opaque
 * document id like `msf:1000000042`, and sending that as the filename would
 * put it in front of whoever reviews the application.
 */
private fun displayName(context: android.content.Context, uri: Uri): String {
    val queried = runCatching {
        context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            val column = cursor.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
            if (column >= 0 && cursor.moveToFirst()) cursor.getString(column) else null
        }
    }.getOrNull()
    return queried?.takeIf { it.isNotBlank() }
        ?: uri.lastPathSegment?.substringAfterLast('/')?.takeIf { it.isNotBlank() }
        ?: "upload"
}

private fun mimeOf(context: android.content.Context, uri: Uri): String =
    context.contentResolver.getType(uri) ?: "application/octet-stream"

internal const val DELETE_OFFLINE = "Couldn't delete the draft — you appear to be offline."
internal const val DELETE_FAILED = "Couldn't delete the draft — try again."
internal const val PUBLISH_OFFLINE =
    "Couldn't publish — you appear to be offline. Your draft is still saved."
internal const val PUBLISH_FAILED = "Couldn't publish right now. Your draft is still saved."

/**
 * What the inline "New series" says when it could not create one.
 *
 * The site prints the server's own sentence and, having none, falls back to
 * "Couldn't create the series — try again." — which says nothing about being
 * offline. On a phone that is the likeliest reason of the two, so it is named.
 */
internal const val SERIES_OFFLINE = "Couldn't create the series — you appear to be offline."
internal const val SERIES_FAILED = "Couldn't create the series — try again."
