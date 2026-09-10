package com.bookween.feature.onboarding

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenChip
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.OnboardingGate
import com.bookween.core.model.OnboardingStep
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.OptionsResult
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.SaveResult
import com.bookween.core.model.Languages
import com.bookween.tokens.BookweenPalette
import kotlinx.coroutines.launch

/**
 * The languages a reader can pick, in the site's order.
 *
 * The list itself lives in `:core:model` now — the editor's language field
 * and the publish flow's Language step need the same sixteen, and two copies
 * of a fixed list is how a seventeenth ends up in one screen and not the
 * other.
 */
internal val LANGUAGES: List<Pair<String, String>> = Languages.ALL


/**
 * Step one: what a reader is interested in.
 *
 * The chips are LIVE server data from `/api/taxonomy`, never a bundled list.
 * The founder can rename or deactivate a category in the dashboard and it
 * takes effect immediately; an APK carrying its own copy would one day offer a
 * slug the server then refuses.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun InterestsRoute(
    profiles: ProfileSource,
    modifier: Modifier = Modifier,
    /**
     * True when this is Settings › Interests rather than the sign-up gate.
     *
     * The site's row used to link at the onboarding step itself, and
     * `proxy.ts` bounces a reader who has already answered to "/" — so the
     * row landed them on the home page. Same picker, its own door.
     */
    inSettings: Boolean = false,
    onNext: () -> Unit = {},
    onBack: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var categories by remember { mutableStateOf(emptyList<TaxonomyEntryDto>()) }
    var chosen by remember { mutableStateOf(emptySet<String>()) }
    var error by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        categories = profiles.categories()
        // Prefill from whatever is already stored, so coming back to a step
        // shows the answers rather than an empty screen.
        (profiles.profile() as? ProfileResult.Found)?.let { chosen = it.profile.interests.toSet() }
    }

    OnboardingShell(
        step = OnboardingStep.INTERESTS,
        heading = "What are you interested in?",
        subtitle = if (inSettings) {
            "Your interests shape the feed. Between one and ${OnboardingGate.MAX_INTERESTS}."
        } else {
            "Choose topics you enjoy reading and writing about. You can change these later."
        },
        modifier = modifier,
        settingsTitle = if (inSettings) "Interests" else null,
        onBack = if (inSettings) onBack else null,
        action = {
            PrimaryButton(
                label = if (inSettings) "Save" else "Pick & Proceed",
                enabled = chosen.isNotEmpty(),
                busy = saving,
                busyLabel = "Saving…",
                tag = OnboardingTags.SUBMIT,
                onClick = {
                    saving = true
                    scope.launch {
                        val result = profiles.saveInterests(chosen.toList())
                        saving = false
                        when (result) {
                            SaveResult.Saved -> onNext()
                            SaveResult.NotAuthenticated -> onSignedOut()
                            is SaveResult.Rejected -> error = result.message
                            else -> error = "Could not save your interests. Try again."
                        }
                    }
                },
            )
        },
    ) {
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for (entry in categories) {
                val selected = entry.slug in chosen
                BookweenChip(
                    label = entry.label,
                    selected = selected,
                    // At the cap, an unselected chip is disabled rather than
                    // silently ignoring the tap — the site's choice, and the
                    // honest one: a control that looks live and does nothing
                    // is worse than one that looks spent.
                    enabled = selected || chosen.size < OnboardingGate.MAX_INTERESTS,
                    onClick = {
                        error = null
                        chosen = if (selected) chosen - entry.slug else chosen + entry.slug
                    },
                    tag = "${OnboardingTags.CHIP}:${entry.slug}",
                )
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
        BookweenLabel(
            "${chosen.size} of ${OnboardingGate.MAX_INTERESTS} chosen",
            12, BookweenPalette.textMuted,
            modifier = Modifier.testTag(OnboardingTags.COUNTER),
        )
        Spacer(modifier = Modifier.height(8.dp))
        OnboardingError(error)
    }
}

/** Step two: the languages a reader reads and writes in. No cap. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LanguageRoute(
    profiles: ProfileSource,
    modifier: Modifier = Modifier,
    /** True when this is Settings › Language — see [InterestsRoute]. */
    inSettings: Boolean = false,
    onNext: () -> Unit = {},
    onBack: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var chosen by remember { mutableStateOf(emptySet<String>()) }
    var error by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        (profiles.profile() as? ProfileResult.Found)?.let { chosen = it.profile.languages.toSet() }
    }

    OnboardingShell(
        step = OnboardingStep.LANGUAGE,
        heading = "Choose your language",
        subtitle = if (inSettings) {
            // Said plainly because it is a hard filter, not a preference: an
            // article in a language nobody ticked never reaches the feed.
            "The feed only shows articles in the languages you pick."
        } else {
            "Select the languages you read and write in. You can change these later."
        },
        modifier = modifier,
        settingsTitle = if (inSettings) "Language" else null,
        onBack = onBack,
        action = {
            PrimaryButton(
                label = if (inSettings) "Save" else "Save & Continue",
                enabled = chosen.isNotEmpty(),
                busy = saving,
                busyLabel = "Saving…",
                tag = OnboardingTags.SUBMIT,
                onClick = {
                    saving = true
                    scope.launch {
                        val result = profiles.saveLanguages(chosen.toList())
                        saving = false
                        when (result) {
                            SaveResult.Saved -> onNext()
                            SaveResult.NotAuthenticated -> onSignedOut()
                            is SaveResult.Rejected -> error = result.message
                            else -> error = "Could not save your languages. Try again."
                        }
                    }
                },
            )
        },
    ) {
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for ((id, label) in LANGUAGES) {
                val selected = id in chosen
                BookweenChip(
                    label = label,
                    selected = selected,
                    onClick = {
                        error = null
                        chosen = if (selected) chosen - id else chosen + id
                    },
                    tag = "${OnboardingTags.CHIP}:$id",
                )
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
        OnboardingError(error)
    }
}

/**
 * Step three: where a reader is.
 *
 * Country and region, and they move together — the server refuses one without
 * the other, and choosing a new country always clears the region, because a
 * region only means anything inside the country it belongs to.
 */
@Composable
fun LocationRoute(
    profiles: ProfileSource,
    modifier: Modifier = Modifier,
    onDone: () -> Unit = {},
    onBack: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var countries by remember { mutableStateOf(emptyList<com.bookween.core.network.GeoOptionDto>()) }
    var regions by remember { mutableStateOf(emptyList<com.bookween.core.network.GeoOptionDto>()) }
    var country by remember { mutableStateOf<com.bookween.core.network.GeoOptionDto?>(null) }
    var region by remember { mutableStateOf<com.bookween.core.network.GeoOptionDto?>(null) }
    var loadingRegions by remember { mutableStateOf(false) }
    var picking by remember { mutableStateOf<LocationField?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        countries = (profiles.countries() as? OptionsResult.Found)?.options.orEmpty()
        (profiles.profile() as? ProfileResult.Found)?.profile?.countryCode?.let { code ->
            country = countries.firstOrNull { it.code == code }
        }
    }

    LaunchedEffect(country?.code) {
        val code = country?.code
        region = null
        if (code == null) { regions = emptyList(); return@LaunchedEffect }
        loadingRegions = true
        regions = (profiles.regions(code) as? OptionsResult.Found)?.options.orEmpty()
        loadingRegions = false
    }

    LocationScreen(
        country = country,
        region = region,
        regions = regions,
        countries = countries,
        loadingRegions = loadingRegions,
        picking = picking,
        error = error,
        saving = saving,
        modifier = modifier,
        onBack = onBack,
        onPick = { picking = it },
        onCountry = { country = it; picking = null; error = null },
        onRegion = { region = it; picking = null; error = null },
        onDismiss = { picking = null },
        onSave = {
            val chosenCountry = country
            val chosenRegion = region
            if (chosenCountry == null || chosenRegion == null) {
                error = "Choose your country and one region to continue."
                return@LocationScreen
            }
            saving = true
            scope.launch {
                val result = profiles.saveLocation(chosenCountry.code, chosenRegion.code)
                saving = false
                when (result) {
                    SaveResult.Saved -> onDone()
                    SaveResult.NotAuthenticated -> onSignedOut()
                    is SaveResult.Rejected -> error = result.message
                    else -> error = "Could not save your location. Try again."
                }
            }
        },
    )
}
