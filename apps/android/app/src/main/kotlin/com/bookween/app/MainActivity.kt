package com.bookween.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import com.bookween.core.network.HttpArticleSource
import com.bookween.feature.reader.ArticleRoute
import com.bookween.tokens.BookweenPalette

/**
 * The app's entry point.
 *
 * Edge-to-edge, and through Material 3, because the founder's rule gives the
 * platform navigation, insets and chrome even though it does not give it
 * Bookween's type and colour.
 *
 * It opens straight onto one article, because there is no feed and no
 * navigation yet. That is a scaffold, not a design: the slug is the article
 * this client was first proved against, and the moment a feed exists this
 * becomes a destination it navigates to.
 */
class MainActivity : ComponentActivity() {

    private val source by lazy { HttpArticleSource(baseUrl = SITE) }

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
                ArticleRoute(slugOrId = OPENING_ARTICLE, source = source, onBack = { finish() })
            }
        }
    }

    private companion object {
        const val SITE = "https://bookween.com"
        const val OPENING_ARTICLE = "\u09AE\u09BE\u09A8\u09C1\u09B7\u09C7\u09B0-" +
            "\u099A\u09CB\u0996-\u098F\u09DC\u09BE\u09A8\u09CB-\u09AF\u09BE\u09AF\u09BC-" +
            "\u0986\u09B2\u09CD\u09B2\u09BE\u09B9\u09B0-\u09A6\u09C3\u09B7\u09CD\u099F\u09BF-" +
            "\u09A8\u09AF\u09BC"
    }
}
