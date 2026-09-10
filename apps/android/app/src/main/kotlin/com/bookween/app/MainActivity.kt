package com.bookween.app

import android.content.Context
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import com.bookween.core.database.BookweenCache
import com.bookween.core.network.HttpArticleSource
import com.bookween.core.network.HttpAccountSource
import com.bookween.core.network.HttpEngagementSource
import com.bookween.core.network.HttpFeedSource
import com.bookween.core.network.HttpAuthSource
import com.bookween.core.network.HttpDiscoverySource
import com.bookween.core.network.HttpPeopleSource
import com.bookween.core.network.HttpProfileSource
import com.bookween.core.network.HttpMessageSource
import com.bookween.core.network.HttpNotificationSource
import com.bookween.core.network.HttpVerificationSource
import com.bookween.core.network.HttpWriteSource
import com.bookween.core.session.BookweenSession
import com.bookween.core.session.KeystoreCipher
import com.bookween.core.session.KeystoreMessageIdentities
import com.bookween.core.session.SecureSessionStore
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

    /**
     * Who is signed in, sealed by the Keystore.
     *
     * Built before the sources, because every one of them takes `session::token`
     * — one credential, presented as `Authorization: Bearer` on every call, with
     * no cookie jar anywhere. That is the whole of the app's authentication, and
     * it is one line here because `bearer()` is registered server-side.
     */
    private val session by lazy {
        BookweenSession(
            store = SecureSessionStore(
                prefs = getSharedPreferences(SESSION_PREFS, Context.MODE_PRIVATE),
                cipher = KeystoreCipher(),
            ),
            auth = HttpAuthSource(baseUrl = SITE),
        )
    }

    private val articles by lazy { cache.articles(HttpArticleSource(baseUrl = SITE, token = session::token)) }
    private val feed by lazy { cache.feed(HttpFeedSource(baseUrl = SITE, token = session::token)) }
    private val discovery by lazy { HttpDiscoverySource(baseUrl = SITE, token = session::token) }
    private val profiles by lazy { HttpProfileSource(baseUrl = SITE, token = session::token) }
    private val people by lazy { HttpPeopleSource(baseUrl = SITE, token = session::token) }

    // Not cached, and that is the point on both counts. The writer gate is
    // re-read fresh on every request server-side and is explicitly not to be
    // trusted from a client, and a draft answered from a cache is a writer
    // shown an older version of their own article than the one they are
    // about to publish.
    private val write by lazy { HttpWriteSource(baseUrl = SITE, token = session::token) }
    private val verification by lazy { HttpVerificationSource(baseUrl = SITE, token = session::token) }
    private val messages by lazy { HttpMessageSource(baseUrl = SITE, token = session::token) }

    /**
     * Liking, saving, sharing and commenting.
     *
     * Not behind the cache, deliberately: a like answered from a cache is a
     * like that did not happen, and a bookmark that appears offline and
     * vanishes on the next load is worse than a button that says it could not.
     */
    private val engagement by lazy { HttpEngagementSource(baseUrl = SITE, token = session::token) }
    private val notifications by lazy { HttpNotificationSource(baseUrl = SITE, token = session::token) }

    /** The screens behind the account menu: bookmarks, memberships, series, earnings. */
    private val account by lazy { HttpAccountSource(baseUrl = SITE, token = session::token) }

    /**
     * This device's message identity, in its own preference file.
     *
     * Separate from the session's, because they have different lifetimes: a
     * sign-out clears the session and must NOT clear this — the same person
     * signing back in on the same phone has to find the same key, or every
     * message ever sealed to it stops opening.
     */
    private val identities by lazy {
        KeystoreMessageIdentities(getSharedPreferences(MESSAGE_PREFS, Context.MODE_PRIVATE))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Before setContent: it installs the window flags the Scaffold's insets
        // are measured from.
        //
        // DARK for both bars, explicitly, rather than the default `auto`.
        // `auto` follows the PHONE's light/dark setting and paints the status
        // bar's clock, battery and signal dark when the phone is in light
        // mode — dark icons on this app's #161616 chrome, which is invisible.
        // That is what the founder saw on 2026-09-10 as an empty strip above
        // the header: not padding, the status bar's own contents, unreadable.
        //
        // Bookween has one palette and it is dark; the app does not adapt to
        // the phone's theme, so neither may the icons drawn on top of it.
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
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
                BookweenApp(
                    feed = feed,
                    articles = articles,
                    discovery = discovery,
                    people = people,
                    session = session,
                    profiles = profiles,
                    write = write,
                    verification = verification,
                    messages = messages,
                    identities = identities,
                    engagement = engagement,
                    notifications = notifications,
                    account = account,
                )
            }
        }
    }

    private companion object {
        const val SITE = "https://bookween.com"

        /**
         * This app's own preference file, holding one entry: the sealed
         * session. Named rather than defaulted so it is obvious what is in it.
         */
        const val SESSION_PREFS = "bookween.session"

        /** The message key and device id, which outlive any one session. */
        const val MESSAGE_PREFS = "bookween.messages"
    }
}
