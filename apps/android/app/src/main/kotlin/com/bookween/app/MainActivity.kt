package com.bookween.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import com.bookween.feature.reader.Article
import com.bookween.feature.reader.ArticleScreen
import com.bookween.tokens.BookweenPalette

/**
 * The app's entry point.
 *
 * Edge-to-edge, and through a Material 3 [Scaffold], because that is Android's
 * convention and the founder's rule says the platform owns navigation, insets
 * and chrome even though it does not own Bookween's type and colour. The
 * Scaffold is what knows the height of the status and navigation bars; the
 * reader is handed them as content padding so an article scrolls UNDER the
 * system bars rather than stopping short of them.
 *
 * ArticleScreen carries its own Scaffold, top bar and insets, so this activity
 * only sets the theme and goes edge-to-edge.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        // Before setContent: it installs the window flags the Scaffold's insets
        // are then measured from.
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            // Bookween's ground, not Material's default surface — the palette
            // is identity and does not adapt.
            MaterialTheme(
                colorScheme = MaterialTheme.colorScheme.copy(
                    background = BookweenPalette.canvas,
                    surface = BookweenPalette.canvas,
                ),
            ) {
                // Nothing is fetched yet — there is no network module — so
                // this opens on an empty article rather than on invented
                // content. The screen is what the feed will navigate into.
                ArticleScreen(article = Article(title = "", authorName = ""))
            }
        }
    }
}
