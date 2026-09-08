package com.bookween.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import com.bookween.core.model.TiptapDocument
import com.bookween.feature.reader.ArticleReader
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
 * The reader's own screen — a top bar, the article's header, the writer, the
 * actions — is not built yet. This is the wiring that will hold it.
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
                Scaffold(modifier = Modifier.fillMaxSize()) { insets ->
                    ArticleReader(
                        document = TiptapDocument.EMPTY,
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = insets,
                    )
                }
            }
        }
    }
}
