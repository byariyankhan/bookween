package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class OnboardingTest {

    private fun profile(
        interests: List<String> = emptyList(),
        languages: List<String> = emptyList(),
        countryCode: String? = null,
        regionCode: String? = null,
    ) = ProfileDto("", "", countryCode, regionCode, interests, languages)

    @Test
    fun `a fresh account starts at interests`() {
        assertEquals(OnboardingStep.INTERESTS, OnboardingGate.firstMissingStep(profile()))
    }

    /**
     * Before the profile has been read at all. Sending a reader onward on a
     * null would let an un-onboarded account through on a failed request.
     */
    @Test
    fun `an unread profile is not a finished one`() {
        assertEquals(OnboardingStep.INTERESTS, OnboardingGate.firstMissingStep(null))
    }

    @Test
    fun `the steps come in the site's order`() {
        assertEquals(
            OnboardingStep.LANGUAGE,
            OnboardingGate.firstMissingStep(profile(interests = listOf("history"))),
        )
        assertEquals(
            OnboardingStep.LOCATION,
            OnboardingGate.firstMissingStep(profile(interests = listOf("history"), languages = listOf("bengali"))),
        )
    }

    /**
     * The pair rule, which the server enforces and this must agree with: half
     * a location is not a location. An app that treated a country alone as
     * done would send a reader to a feed the site would have kept them out of.
     */
    @Test
    fun `half a location is still the location step`() {
        val half = profile(interests = listOf("history"), languages = listOf("bengali"), countryCode = "BD")
        assertEquals(OnboardingStep.LOCATION, OnboardingGate.firstMissingStep(half))

        val otherHalf = profile(interests = listOf("history"), languages = listOf("bengali"), regionCode = "A")
        assertEquals(OnboardingStep.LOCATION, OnboardingGate.firstMissingStep(otherHalf))
    }

    /** An empty string is not an answer either, and JSON is full of them. */
    @Test
    fun `an empty code counts as absent`() {
        val blank = profile(
            interests = listOf("history"), languages = listOf("bengali"),
            countryCode = "", regionCode = "",
        )
        assertEquals(OnboardingStep.LOCATION, OnboardingGate.firstMissingStep(blank))
    }

    @Test
    fun `all three answered is nothing missing`() {
        val done = profile(
            interests = listOf("history", "society-culture"),
            languages = listOf("bengali", "english"),
            countryCode = "BD",
            regionCode = "A",
        )
        assertNull(OnboardingGate.firstMissingStep(done))
    }
}
