package com.bookween.app

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.view.WindowManager
import androidx.test.core.app.ApplicationProvider
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertEquals

/**
 * How the window answers the keyboard.
 *
 * The app is edge-to-edge, so the window is not resized under the keyboard:
 * the IME arrives as an inset and each screen with a field pays it once, with
 * `WindowInsets.ime`. Left unspecified in the manifest, the system chooses
 * between resizing and panning per device — and a screen that is resized AND
 * pays the inset itself pays twice, which is a band of empty canvas between
 * the control and the keyboard. The founder photographed exactly that while
 * typing an article on 2026-09-10, and the message composer had it before.
 */
@RunWith(RobolectricTestRunner::class)
class SoftInputTest {

    @Test
    fun `the activity declares adjustResize rather than leaving it to the device`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val activity = context.packageManager.getActivityInfo(
            ComponentName(context, MainActivity::class.java),
            PackageManager.GET_META_DATA,
        )
        assertEquals(
            WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE,
            activity.softInputMode and WindowManager.LayoutParams.SOFT_INPUT_MASK_ADJUST,
            "the manifest must say what happens when the keyboard opens",
        )
    }
}
