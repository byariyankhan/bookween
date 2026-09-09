package com.bookween.core.database

import android.content.Context
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.FeedSource

/**
 * The cache, as the rest of the app sees it.
 *
 * Nothing outside this module should know that the storage is Room, and this
 * exists so nothing has to: it hands back the same [FeedSource] and
 * [ArticleSource] interfaces the network already speaks, with the cache in
 * front.
 *
 * That is not tidiness. `BookweenDatabase` extends `RoomDatabase`, which is an
 * `implementation` dependency, so touching it from :app failed to compile with
 * "Cannot access 'androidx.room.RoomDatabase' which is a supertype" — the same
 * shape of leak the HTTP client had when its constructor took an OkHttpClient.
 * Both times the answer was to stop exposing the library rather than to export
 * it.
 */
class BookweenCache private constructor(private val db: BookweenDatabase) {

    /** The feed, answered from storage when the network cannot. */
    fun feed(remote: FeedSource): FeedSource = CachingFeedSource(remote, db.feed())

    /** Articles, kept so one read once stays readable with no connection. */
    fun articles(remote: ArticleSource): ArticleSource = CachingArticleSource(remote, db.articles())

    companion object {
        fun open(context: Context): BookweenCache = BookweenCache(BookweenDatabase.open(context))
    }
}
