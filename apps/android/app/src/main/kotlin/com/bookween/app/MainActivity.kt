package com.bookween.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.bookween.core.database.BookweenCache
import com.bookween.core.network.HttpArticleSource
import com.bookween.core.network.HttpFeedSource
import com.bookween.feature.feed.FeedRoute
import com.bookween.feature.reader.ArticleRoute
import com.bookween.tokens.BookweenPalette

/**
 * The app: a feed, and an article you reach from it.
 *
 * Navigation is one piece of state rather than a navigation library, and that
 * is a decision to revisit rather than a shortcut. With two destinations, a
 * library buys a back stack this already has and costs a dependency, a
 * serialization format for arguments and a set of conventions. When there are
 * profiles, categories, search and deep links — Phase 1's remaining screens —
 * that trade turns over, and the right moment to add one is when the SECOND
 * thing needs to navigate, not the first.
 *
 * Deep links are what will force it: an intent arriving from outside has to
 * open a destination directly, and reconstructing a stack by hand is where
 * hand-rolled navigation stops being cheaper.
 */
class MainActivity : ComponentActivity() {

    // Every read goes through the cache, so the app opens on something and an
    // article read once stays readable with no connection. The HTTP sources are
    // wrapped rather than replaced: the network is still the first thing asked,
    // and the cache answers only when it cannot.
    private val cache by lazy { BookweenCache.open(this) }
    private val articles by lazy { cache.articles(HttpArticleSource(baseUrl = SITE)) }
    private val feed by lazy { cache.feed(HttpFeedSource(baseUrl = SITE)) }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Before setContent: it installs the window flags the Scaffold's insets
        // are measured from.
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                // Bookween's ground, not Material's default surface — the
                // palette is identity and does not adapt.
                colorScheme = MaterialTheme.colorScheme.copy(
                    background = BookweenPalette.canvas,
                    surface = BookweenPalette.canvas,
                ),
            ) {
                var open by remember { mutableStateOf<String?>(null) }
                val reading = open

                if (reading == null) {
                    FeedRoute(
                        source = feed,
                        // A card opens by SLUG where it has one: /article/{slug}
                        // is the canonical URL and the id is the fallback the
                        // API also accepts.
                        onOpen = { post -> open = post.slug ?: post.id },
                    )
                } else {
                    // The system back gesture must leave the article, not the
                    // app. Registered only while an article is open, so on the
                    // feed the gesture still closes Bookween the way Android
                    // expects.
                    BackHandler { open = null }
                    ArticleRoute(
                        slugOrId = reading,
                        source = articles,
                        onBack = { open = null },
                    )
                }
            }
        }
    }

    private companion object {
        const val SITE = "https://bookween.com"
    }
}
