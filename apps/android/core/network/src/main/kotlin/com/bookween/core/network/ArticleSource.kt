package com.bookween.core.network

import com.bookween.core.model.ArticleDto

/** Where an article comes from. An interface so a screen can be tested without one. */
interface ArticleSource {
    suspend fun article(slugOrId: String): ArticleResult
}

/**
 * What came back.
 *
 * A sealed result rather than an exception, because every one of these is a
 * thing the screen has to SAY, and a reader deserves different words for "this
 * article is gone" and "your phone is offline".
 *
 * The three authentication states are the ones
 * `packages/api-contract/contract/authentication.md` tells every client to keep
 * apart. Conflating them produces a loop the web does not have: a suspended
 * reader sent to the email-verification screen never gets out of it.
 */
sealed interface ArticleResult {
    data class Found(val article: ArticleDto) : ArticleResult

    /** 404 — no such article, or it is not published. */
    data object NotFound : ArticleResult

    /** 401 — the stored token is gone. Wipe it and show sign-in. */
    data object NotAuthenticated : ArticleResult

    /** 403 — signed in, but the account has not verified its email. */
    data object NotVerified : ArticleResult

    /** 429 — asked too often. `retryAfterSeconds` is the server's own hint. */
    data class RateLimited(val retryAfterSeconds: Int?) : ArticleResult

    /** No network, DNS failure, a dropped connection. Worth retrying. */
    data class Offline(val cause: String) : ArticleResult

    /** A 5xx, or a 200 whose body could not be read. */
    data class Failed(val reason: String) : ArticleResult
}
