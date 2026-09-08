package com.bookween.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.bookween.core.model.TiptapDocument
import com.bookween.core.model.TiptapNode

/**
 * The app's entry point, and for now not much more.
 *
 * It exists at this stage so that `assembleDebug` compiles a real Android
 * application against the shared module rather than proving only that a JVM
 * library builds. The reader, the feed and the rest arrive as their feature
 * modules do; this file is the thing they will be reached from, not the place
 * they will live.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface {
                    ArticleOutline(TiptapDocument.EMPTY)
                }
            }
        }
    }
}

/**
 * A deliberately plain listing of a document's blocks.
 *
 * Not the reader — the reader is Compose against the design tokens and belongs
 * in feature/reader. This is here to hold the wiring honest: it consumes
 * [TiptapDocument] from :core:model, so the app module genuinely depends on the
 * parser and the build would fail if that link broke.
 */
@Composable
fun ArticleOutline(document: TiptapDocument, modifier: Modifier = Modifier) {
    Column(modifier = modifier.padding(16.dp)) {
        for (block in document.blocks) {
            Text(
                text = when (block) {
                    is TiptapNode.Heading -> "H${block.level}"
                    is TiptapNode.Paragraph -> block.content.joinToString("") { it.text }
                    is TiptapNode.Image -> block.alt ?: block.src
                    else -> block::class.simpleName.orEmpty()
                },
                style = MaterialTheme.typography.bodyMedium,
            )
        }
    }
}
