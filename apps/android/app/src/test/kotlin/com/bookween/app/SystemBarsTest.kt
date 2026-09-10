package com.bookween.app

import androidx.core.view.WindowInsetsControllerCompat
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertFalse

/**
 * The clock and the battery, drawn light.
 *
 * `enableEdgeToEdge()` with no arguments follows the PHONE's light/dark
 * setting: on a phone in light mode it paints the status bar's contents dark,
 * and dark icons on this app's #161616 chrome are invisible. The founder
 * photographed it on 2026-09-10 as an empty strip above the header — which is
 * what an unreadable status bar looks like.
 *
 * Bookween has one palette and it is dark. The app does not adapt to the
 * phone's theme, so neither may the icons drawn on top of it.
 */
@RunWith(RobolectricTestRunner::class)
class SystemBarsTest {

    @Test
    fun `the system bars are told this app is dark, whatever the phone is set to`() {
        val activity = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        val controller = WindowInsetsControllerCompat(activity.window, activity.window.decorView)

        assertFalse(
            controller.isAppearanceLightStatusBars,
            "the status bar was asked for dark icons, which vanish on Bookween's chrome",
        )
        assertFalse(
            controller.isAppearanceLightNavigationBars,
            "the navigation bar was asked for dark icons",
        )
    }
}
