package com.bookween.core.model

/**
 * The sixteen languages, in the site's order.
 *
 * Bundled rather than fetched, and that is the one list where bundling is
 * right: `apps/web/src/lib/languages.ts` is a fixed set with a validator on
 * the server keyed to the same ids, and no endpoint serves it.
 *
 * It lives here, in the module both the onboarding picker and the editor's
 * language field can see, because two copies of a fixed list is how a
 * seventeenth language ends up in one screen and not the other. The publish
 * endpoint is stricter than a presence check — it demands an id from this
 * exact list, because the feed's hard language filter compares it against
 * `profile.languages` and a label like "English" would silently make the post
 * invisible.
 */
object Languages {
    val ALL: List<Pair<String, String>> = listOf(
        "bengali" to "বাংলা (Bengali)",
        "english" to "English",
        "hindi" to "हिन्दी (Hindi)",
        "arabic" to "(Arabic) العربية",
        "spanish" to "Español (Spanish)",
        "french" to "Français (French)",
        "german" to "Deutsch (German)",
        "japanese" to "日本語 (Japanese)",
        "korean" to "한국어 (Korean)",
        "portuguese" to "Português (Portuguese)",
        "turkish" to "Türkçe (Turkish)",
        "italian" to "Italiano (Italian)",
        "russian" to "Русский (Russian)",
        "chinese" to "中文 (Chinese)",
        "thai" to "ไทย (Thai)",
        "indonesian" to "Bahasa Indonesia",
    )

    fun label(id: String?): String? = ALL.firstOrNull { it.first == id }?.second

    fun isLanguageId(id: String?): Boolean = ALL.any { it.first == id }
}
