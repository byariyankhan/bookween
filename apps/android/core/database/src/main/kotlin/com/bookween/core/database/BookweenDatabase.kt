package com.bookween.core.database

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction

@Dao
interface FeedDao {
    /**
     * The feed in the SERVER's order.
     *
     * `ORDER BY position` and not by date: the ranking is personal and computed
     * server-side, and re-sorting it locally by `publishedAt` would quietly
     * replace the product's feed with a reverse-chronological list.
     */
    @Query("SELECT * FROM cached_post ORDER BY position ASC")
    suspend fun posts(): List<CachedPost>

    @Query("SELECT MIN(cachedAt) FROM cached_post")
    suspend fun oldestCachedAt(): Long?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(posts: List<CachedPost>)

    @Query("DELETE FROM cached_post")
    suspend fun clear()

    /**
     * Replace the whole feed in one transaction.
     *
     * Deleting and inserting separately leaves a window where the cache is
     * EMPTY, and a reader who opens the app in that window sees nothing at all.
     */
    @Transaction
    suspend fun replaceAll(posts: List<CachedPost>) {
        clear()
        insert(posts)
    }
}

@Dao
interface ArticleDao {
    @Query("SELECT * FROM cached_article WHERE slugOrId = :key")
    suspend fun article(key: String): CachedArticle?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(article: CachedArticle)

    @Query("SELECT COUNT(*) FROM cached_article")
    suspend fun count(): Int

    /**
     * Keep the newest [keep] articles and drop the rest.
     *
     * A reader who scrolls for an hour would otherwise accumulate every article
     * they opened, body and all, on a phone that may not have the room.
     */
    @Query(
        "DELETE FROM cached_article WHERE slugOrId NOT IN " +
            "(SELECT slugOrId FROM cached_article ORDER BY cachedAt DESC LIMIT :keep)",
    )
    suspend fun trimTo(keep: Int)
}

@Database(entities = [CachedPost::class, CachedArticle::class], version = 1, exportSchema = false)
abstract class BookweenDatabase : RoomDatabase() {
    abstract fun feed(): FeedDao
    abstract fun articles(): ArticleDao

    companion object {
        /**
         * How many articles are kept. Twenty full bodies is a few hundred
         * kilobytes and more than anyone re-opens.
         */
        const val ARTICLE_LIMIT = 20

        fun open(context: Context): BookweenDatabase =
            Room.databaseBuilder(context.applicationContext, BookweenDatabase::class.java, "bookween.db")
                // A cache, not a record. If the schema ever moves, throwing the
                // old rows away costs a reader one refresh; writing migrations
                // for data the server can resend costs everyone forever.
                .fallbackToDestructiveMigration()
                .build()
    }
}
