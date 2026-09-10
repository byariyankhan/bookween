package com.bookween.feature.onboarding

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.bookween.core.model.OnboardingGate
import com.bookween.core.model.ProfileDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.AvatarResult
import com.bookween.core.network.GeoOptionDto
import com.bookween.core.network.OptionsResult
import com.bookween.core.network.ProfileCodeResult
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.SaveResult
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class OnboardingTest {

    @get:Rule val compose = createComposeRule()

    private val categories = listOf(
        TaxonomyEntryDto("society-culture", "সমাজ ও সংস্কৃতি"),
        TaxonomyEntryDto("politics-governance", "Politics & Governance"),
        TaxonomyEntryDto("history", "History"),
        TaxonomyEntryDto("science", "Science"),
        TaxonomyEntryDto("sport", "Sport"),
        TaxonomyEntryDto("economy", "Economy"),
        TaxonomyEntryDto("travel", "Travel"),
    )

    private open class Fake(
        private val profile: ProfileDto = ProfileDto("", "", null, null, emptyList(), emptyList()),
        private val cats: List<TaxonomyEntryDto> = emptyList(),
        private val save: SaveResult = SaveResult.Saved,
    ) : ProfileSource {
        val savedInterests = mutableListOf<List<String>>()
        val savedLanguages = mutableListOf<List<String>>()
        val savedLocations = mutableListOf<Pair<String, String>>()
        override suspend fun profile() = ProfileResult.Found(profile)
        override suspend fun categories() = cats
        override suspend fun saveInterests(slugs: List<String>) = save.also { savedInterests += slugs }
        override suspend fun saveLanguages(ids: List<String>) = save.also { savedLanguages += ids }
        override suspend fun saveLocation(countryCode: String, regionCode: String) =
            save.also { savedLocations += countryCode to regionCode }
        // Onboarding asks for none of these. They are here because the one
        // interface serves the settings screen too, and a fake that lies about
        // what it saved would be worse than one that refuses to answer.
        override suspend fun saveAbout(bio: String, about: String) = save
        override suspend fun saveMembershipPrice(cents: Int?) = save
        override suspend fun profileCode() = ProfileCodeResult.Failed("not used in onboarding")
        override suspend fun setAvatar(url: String?) = SaveResult.Saved
        override suspend fun setName(name: String) = SaveResult.Saved
    override suspend fun uploadAvatar(bytes: ByteArray, filename: String, mimeType: String) =
            AvatarResult.Failed("not used in onboarding")
        override suspend fun mutedNotifications() = emptyList<String>()
        override suspend fun saveMutedNotifications(types: List<String>) = save
        override suspend fun countries() = OptionsResult.Found(
            listOf(GeoOptionDto("BD", "Bangladesh"), GeoOptionDto("AX", "Åland Islands")),
        )
        override suspend fun regions(countryCode: String) = OptionsResult.Found(
            listOf(GeoOptionDto("A", "Barisal"), GeoOptionDto("B", "Chittagong")),
        )
    }

    // ---- interests ----

    @Test
    fun `the interests step says what the site says`() {
        compose.setContent { InterestsRoute(Fake(cats = categories)) }
        compose.waitForIdle()

        compose.onNodeWithText("What are you interested in?").assertIsDisplayed()
        compose.onNodeWithText(
            "Choose topics you enjoy reading and writing about. You can change these later.",
        ).assertIsDisplayed()
        compose.onNodeWithText("Pick & Proceed").assertIsDisplayed()
    }

    /**
     * The chips come from the server, not from the APK. A category renamed or
     * deactivated in the dashboard takes effect immediately; a bundled copy
     * would one day offer a slug the server then refuses.
     */
    @Test
    fun `the chips are whatever the taxonomy sent`() {
        compose.setContent { InterestsRoute(Fake(cats = categories)) }
        compose.waitForIdle()

        compose.onNodeWithText("সমাজ ও সংস্কৃতি").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("History").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `nothing chosen means nothing to submit`() {
        compose.setContent { InterestsRoute(Fake(cats = categories)) }
        compose.waitForIdle()

        compose.onNodeWithTag(OnboardingTags.SUBMIT).assertIsNotEnabled()
        compose.onNodeWithText("0 of 6 chosen").performScrollTo().assertIsDisplayed()
    }

    /**
     * At the cap, an unselected chip is DISABLED rather than silently ignoring
     * the tap — the site's choice and the honest one. A control that looks
     * live and does nothing is worse than one that looks spent.
     */
    @Test
    fun `the seventh interest cannot be chosen, and says so by going dead`() {
        val fake = Fake(cats = categories)
        compose.setContent { InterestsRoute(fake) }
        compose.waitForIdle()

        for (entry in categories.take(OnboardingGate.MAX_INTERESTS)) {
            compose.onNodeWithTag("${OnboardingTags.CHIP}:${entry.slug}").performScrollTo().performClick()
        }
        compose.waitForIdle()

        compose.onNodeWithText("6 of 6 chosen").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag("${OnboardingTags.CHIP}:travel").assertIsNotEnabled()
        // And a chosen one can still be un-chosen, or the reader would be stuck.
        compose.onNodeWithTag("${OnboardingTags.CHIP}:history").assertIsEnabled()

        compose.onNodeWithTag(OnboardingTags.SUBMIT).performClick()
        compose.waitForIdle()
        assertEquals(6, fake.savedInterests.single().size)
    }

    @Test
    fun `what is already stored comes back selected`() {
        val stored = ProfileDto("", "", null, null, listOf("history", "science"), emptyList())
        compose.setContent { InterestsRoute(Fake(profile = stored, cats = categories)) }
        compose.waitForIdle()

        compose.onNodeWithText("2 of 6 chosen").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a refusal is shown in the server's own words`() {
        val fake = Fake(cats = categories, save = SaveResult.Rejected("Choose between 1 and 6 interests."))
        compose.setContent { InterestsRoute(fake) }
        compose.waitForIdle()

        compose.onNodeWithTag("${OnboardingTags.CHIP}:history").performScrollTo().performClick()
        compose.onNodeWithTag(OnboardingTags.SUBMIT).performClick()
        compose.waitForIdle()

        compose.onNodeWithText("Choose between 1 and 6 interests.").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a 401 while saving sends the reader to sign in`() {
        var signedOut = false
        compose.setContent {
            InterestsRoute(
                Fake(cats = categories, save = SaveResult.NotAuthenticated),
                onSignedOut = { signedOut = true },
            )
        }
        compose.waitForIdle()

        compose.onNodeWithTag("${OnboardingTags.CHIP}:history").performScrollTo().performClick()
        compose.onNodeWithTag(OnboardingTags.SUBMIT).performClick()
        compose.waitForIdle()

        assertEquals(true, signedOut)
    }

    // ---- languages ----

    // ---- the same pickers, entered from Settings -------------------------

    /**
     * Settings › Language and Settings › Interests are these very chips.
     *
     * The rows used to open the ONBOARDING step, and the site's gate closes
     * that step once all three answers exist — so the row landed the reader
     * on the home page instead of the picker (founder, 2026-09-10). What the
     * settings entrance must not carry over is the gate's furniture: a
     * three-step indicator on a settings screen describes a gate nobody is
     * standing in, and "Pick & Proceed" is a sentence about a flow that is
     * over.
     */
    @Test
    fun `the settings entrance is titled, has no step indicator, and saves`() {
        compose.setContent { InterestsRoute(Fake(cats = categories), inSettings = true) }
        compose.waitForIdle()

        compose.onNodeWithText("Interests").assertIsDisplayed()
        compose.onNodeWithText("Save").assertIsDisplayed()
        compose.onAllNodesWithTag(OnboardingTags.INDICATOR).assertCountEquals(0)
        compose.onAllNodesWithText("What are you interested in?").assertCountEquals(0)
    }

    @Test
    fun `saving from settings goes back, not on to the next step`() {
        var next = 0
        compose.setContent {
            InterestsRoute(
                Fake(cats = categories, profile = ProfileDto("", "", null, null, listOf("history"), emptyList())),
                inSettings = true,
                onNext = { next += 1 },
            )
        }
        compose.waitForIdle()

        // No performScrollTo: in the settings shell the button is pinned
        // under the chips rather than inside their scroll, so there is no
        // scrollable ancestor to scroll.
        compose.onNodeWithTag(OnboardingTags.SUBMIT).performClick()
        compose.waitForIdle()

        // `onNext` is what the caller wires to popBackStack() from Settings;
        // what matters here is that saving still reports success exactly once.
        assertEquals(1, next)
    }

    @Test
    fun `the language row's own entrance says what the filter does`() {
        compose.setContent { LanguageRoute(Fake(), inSettings = true) }
        compose.waitForIdle()

        compose.onNodeWithText("Language").assertIsDisplayed()
        compose.onNodeWithText("The feed only shows articles in the languages you pick.")
            .assertIsDisplayed()
        compose.onAllNodesWithTag(OnboardingTags.INDICATOR).assertCountEquals(0)
    }

    @Test
    fun `the language step offers the site's sixteen, in its order`() {
        assertEquals(16, LANGUAGES.size)
        assertEquals("bengali", LANGUAGES.first().first)
        assertEquals("বাংলা (Bengali)", LANGUAGES.first().second)
        assertEquals("english", LANGUAGES[1].first)
    }

    /** No cap on this step — the site imposes none and neither does this. */
    @Test
    fun `every language can be chosen at once`() {
        val fake = Fake()
        compose.setContent { LanguageRoute(fake) }
        compose.waitForIdle()

        for ((id, _) in LANGUAGES) {
            compose.onNodeWithTag("${OnboardingTags.CHIP}:$id").performScrollTo().performClick()
        }
        compose.onNodeWithTag(OnboardingTags.SUBMIT).performClick()
        compose.waitForIdle()

        assertEquals(LANGUAGES.size, fake.savedLanguages.single().size)
    }

    // ---- location ----

    @Test
    fun `the region field cannot be opened before a country is chosen`() {
        compose.setContent { LocationRoute(Fake()) }
        compose.waitForIdle()

        compose.onNodeWithText("Choose a country first").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Select your country").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(OnboardingTags.SUBMIT).assertIsNotEnabled()
    }

    /** The founder's string, carried exactly, three or not. */
    @Test
    fun `the region helper is the site's own sentence`() {
        compose.setContent { LocationRoute(Fake()) }
        compose.waitForIdle()

        compose.onNodeWithText("You can choose only one from these three.")
            .performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a country and a region are saved together`() {
        val fake = Fake()
        compose.setContent { LocationRoute(fake) }
        compose.waitForIdle()

        compose.onNodeWithTag(LocationTags.COUNTRY).performScrollTo().performClick()
        compose.waitForIdle()
        compose.onNodeWithTag("${LocationTags.OPTION}:BD").performClick()
        compose.waitForIdle()

        compose.onNodeWithTag(LocationTags.REGION).performScrollTo().performClick()
        compose.waitForIdle()
        compose.onNodeWithTag("${LocationTags.OPTION}:A").performClick()
        compose.waitForIdle()

        compose.onNodeWithTag(OnboardingTags.SUBMIT).performClick()
        compose.waitForIdle()

        assertEquals("BD" to "A", fake.savedLocations.single())
    }

    // ---- the search fold ----

    /**
     * A reader looking for Åland types "Aland", and one looking for Cox's
     * Bazar should not have to find the apostrophe.
     */
    @Test
    fun `searching ignores accents and punctuation`() {
        val options = listOf(
            GeoOptionDto("AX", "Åland Islands"),
            GeoOptionDto("BD", "Bangladesh"),
            GeoOptionDto("CX", "Cox's Bazar"),
        )

        assertEquals(listOf("AX"), search(options, "aland").map { it.code })
        assertEquals(listOf("AX"), search(options, "Åland").map { it.code })
        assertEquals(listOf("CX"), search(options, "coxs").map { it.code })
        assertEquals(listOf("BD"), search(options, "BANGLA").map { it.code })
        assertEquals(3, search(options, "").size)
        assertEquals(emptyList(), search(options, "zzz").map { it.code })
    }
}
