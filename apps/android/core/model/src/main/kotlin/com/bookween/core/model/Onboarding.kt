package com.bookween.core.model

/** The reader's own answers, as `GET /api/user/profile` returns them. */
data class ProfileDto(
    val bio: String,
    val about: String,
    val countryCode: String?,
    val regionCode: String?,
    val interests: List<String>,
    val languages: List<String>,
)

/** One step of onboarding, in the order the site asks them. */
enum class OnboardingStep(val key: String) {
    INTERESTS("interests"),
    LANGUAGE("language"),
    LOCATION("location"),
}

/**
 * What a reader still has to answer.
 *
 * Ported from `apps/web/src/lib/onboarding.ts`, including the reason it is a
 * derivation and not a stored flag: a flag can disagree with the data — set
 * once, then the interests are cleared in Settings, and the gate waves through
 * an account that has none. The question asked here is always "is anything
 * still missing".
 *
 * The web enforces this in `proxy.ts` by redirecting PAGE requests. Its API
 * does not enforce it at all — a reader mid-onboarding gets a 200 from
 * `/api/feed/page`, verified against a real server in
 * `apps/web/scripts/verify-onboarding-contract.mjs`. So this is not a wall the
 * app is forced into; it is a wall the app chooses, because the product is the
 * same product on both.
 */
object OnboardingGate {
    fun firstMissingStep(profile: ProfileDto?): OnboardingStep? = when {
        profile == null -> OnboardingStep.INTERESTS
        profile.interests.isEmpty() -> OnboardingStep.INTERESTS
        profile.languages.isEmpty() -> OnboardingStep.LANGUAGE
        profile.countryCode.isNullOrEmpty() || profile.regionCode.isNullOrEmpty() -> OnboardingStep.LOCATION
        else -> null
    }

    /** At most six, and at least one — the server's own rule. */
    const val MAX_INTERESTS = 6
}
