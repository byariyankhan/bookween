package com.bookween.feature.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldBox
import com.bookween.core.design.FieldLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.OnboardingStep
import com.bookween.core.network.GeoOptionDto
import com.bookween.tokens.BookweenPalette

/** Which of the two pickers is open. */
enum class LocationField { COUNTRY, REGION }

object LocationTags {
    const val COUNTRY = "location:country"
    const val REGION = "location:region"
    const val SHEET = "location:sheet"
    const val SEARCH = "location:search"
    const val OPTION = "location:option"
    const val EMPTY = "location:empty"
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LocationScreen(
    country: GeoOptionDto?,
    region: GeoOptionDto?,
    countries: List<GeoOptionDto>,
    regions: List<GeoOptionDto>,
    modifier: Modifier = Modifier,
    loadingRegions: Boolean = false,
    picking: LocationField? = null,
    error: String? = null,
    saving: Boolean = false,
    onBack: () -> Unit = {},
    onPick: (LocationField) -> Unit = {},
    onCountry: (GeoOptionDto) -> Unit = {},
    onRegion: (GeoOptionDto) -> Unit = {},
    onDismiss: () -> Unit = {},
    onSave: () -> Unit = {},
) {
    OnboardingShell(
        step = OnboardingStep.LOCATION,
        heading = "Where are you based?",
        subtitle = "This helps us show you relevant articles and connect you with nearby readers.",
        modifier = modifier,
        onBack = onBack,
        action = {
            PrimaryButton(
                label = "Done",
                enabled = country != null && region != null,
                busy = saving,
                busyLabel = "Saving…",
                tag = OnboardingTags.SUBMIT,
                onClick = onSave,
            )
        },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                FieldLabel("Country")
                Trigger(
                    label = country?.name ?: "Select your country",
                    chosen = country != null,
                    enabled = countries.isNotEmpty(),
                    tag = LocationTags.COUNTRY,
                    onClick = { onPick(LocationField.COUNTRY) },
                )
            }

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                FieldLabel("City / State / Region")
                Trigger(
                    label = region?.name ?: when {
                        country == null -> "Choose a country first"
                        loadingRegions -> "Loading…"
                        regions.isEmpty() -> "No regions available"
                        else -> "Select one"
                    },
                    chosen = region != null,
                    // The region field cannot be opened until there is a
                    // country, the fetch has settled and there is something in
                    // it — the site's three conditions, all of which are real.
                    enabled = country != null && !loadingRegions && regions.isNotEmpty(),
                    tag = LocationTags.REGION,
                    onClick = { onPick(LocationField.REGION) },
                )
                // The founder's string, carried exactly. There are not three
                // of anything on this screen; it is the copy nonetheless.
                BookweenLabel("You can choose only one from these three.", 12, BookweenPalette.textMuted)
            }

            OnboardingError(error)
        }
    }

    if (picking != null) {
        val sheetState = rememberModalBottomSheetState()
        ModalBottomSheet(
            onDismissRequest = onDismiss,
            sheetState = sheetState,
            containerColor = BookweenPalette.surface,
            modifier = Modifier.testTag(LocationTags.SHEET),
        ) {
            OptionSheet(
                title = if (picking == LocationField.COUNTRY) "Country" else "City / State / Region",
                placeholder = if (picking == LocationField.COUNTRY) "Search countries" else "Search regions",
                options = if (picking == LocationField.COUNTRY) countries else regions,
                selected = if (picking == LocationField.COUNTRY) country else region,
                onChoose = { if (picking == LocationField.COUNTRY) onCountry(it) else onRegion(it) },
            )
        }
    }
}

/**
 * A field that opens a picker.
 *
 * The site draws a select trigger with a chevron; on a phone it opens a
 * bottom sheet, which is what the site does at this width too — and what
 * Android does everywhere. The control is the platform's, the field is the
 * site's: 48dp, `--radius-card`, `--color-input`, muted until chosen.
 */
@Composable
private fun Trigger(
    label: String,
    chosen: Boolean,
    enabled: Boolean,
    tag: String,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .background(BookweenPalette.input)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.CardRadius))
            .then(if (enabled) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(horizontal = 16.dp)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        BookweenLabel(
            label, 14,
            if (chosen) BookweenPalette.text else BookweenPalette.textMuted,
        )
        BookweenLabel("⌄", 14, BookweenPalette.textMuted)
    }
}

/**
 * The list, filtered as you type.
 *
 * Diacritic-insensitive, because a reader looking for Åland types "Aland" and
 * one looking for Cox's Bazar should not have to find the apostrophe.
 */
@Composable
private fun OptionSheet(
    title: String,
    placeholder: String,
    options: List<GeoOptionDto>,
    selected: GeoOptionDto?,
    onChoose: (GeoOptionDto) -> Unit,
) {
    var query by remember { mutableStateOf("") }
    val matches = remember(query, options) { search(options, query) }

    Column(
        modifier = Modifier.fillMaxWidth().heightIn(max = 560.dp).padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        BookweenLabel(title, 16, BookweenPalette.text, FontWeight.W700)
        FieldBox(
            value = query,
            onValueChange = { query = it },
            placeholder = placeholder,
            imeAction = ImeAction.Search,
            tag = LocationTags.SEARCH,
        )
        if (matches.isEmpty()) {
            // The one string on this whole surface with curly quotes in it.
            BookweenLabel(
                "Nothing matches “$query”.", 14, BookweenPalette.textMuted,
                modifier = Modifier.padding(vertical = 24.dp).testTag(LocationTags.EMPTY),
            )
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                items(matches, key = { it.code }) { option ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                            .clickable { onChoose(option) }
                            .padding(horizontal = 12.dp, vertical = 12.dp)
                            .testTag("${LocationTags.OPTION}:${option.code}"),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        BookweenLabel(option.name, 14, BookweenPalette.text)
                        if (option.code == selected?.code) {
                            BookweenLabel("✓", 14, BookweenPalette.accent)
                        }
                    }
                }
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
    }
}

/**
 * Matching, ignoring accents and case.
 *
 * `Åland` must be found by "aland" and `Cox's Bazar` by "coxs". Decomposing to
 * NFD and dropping the combining marks does both — the same fold
 * `apps/web/src/lib/geo-search.ts` performs.
 */
internal fun search(options: List<GeoOptionDto>, query: String): List<GeoOptionDto> {
    val needle = fold(query)
    if (needle.isEmpty()) return options
    return options.filter { fold(it.name).contains(needle) }
}

private fun fold(value: String): String =
    java.text.Normalizer.normalize(value, java.text.Normalizer.Form.NFD)
        .filter { it.category != CharCategory.NON_SPACING_MARK && it.isLetterOrDigit() }
        .lowercase()
