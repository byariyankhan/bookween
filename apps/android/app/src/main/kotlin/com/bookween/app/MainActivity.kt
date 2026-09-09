package com.bookween.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import com.bookween.core.database.BookweenCache
import com.bookween.core.network.HttpArticleSource
import com.bookween.core.network.HttpFeedSource
import com.bookween.core.network.HttpDiscoverySource
import com.bookween.tokens.BookweenPalette

/**
 * The app: a feed, and an article you reach from it.
 *
 * Navigation moved to a library here, which the README predicted: deep links
 * are what turned the trade over. An intent arriving from outside has to open a
 * destination directly and leave a sensible back stack behind it, and
 * reconstructing that by hand is where hand-rolled navigation stops being
 * cheaper. The graph lives in BookweenApp.
 */
class MainActivity : ComponentActivity() {

    // Every read goes through the cache, so the app opens on something and an
    // article read once stays readable with no connection. The HTTP sources are
    // wrapped rather than replaced: the network is still the first thing asked,
    // and the cache answers only when it cannot.
    private val cache by lazy { BookweenCache.open(this) }
    private val articles by lazy { cache.articles(HttpArticleSource(baseUrl = SITE)) }
    private val feed by lazy { cache.feed(HttpFeedSource(baseUrl = SITE)) }
    private val discovery by lazy { HttpDiscoverySource(baseUrl = SITE) }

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
                BookweenApp(feed = feed, articles = articles, discovery = discovery)
            }
        }
    }

    private companion object {
        const val SITE = "https://bookween.com"
    }
}
