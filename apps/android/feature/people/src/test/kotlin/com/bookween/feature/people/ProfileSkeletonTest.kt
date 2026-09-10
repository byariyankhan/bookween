package com.bookween.feature.people

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * A profile, before it arrives — Figma 14.03.
 *
 * What this replaced was not a spinner but NOTHING: `loaded == null -> Unit`,
 * an empty canvas, which reads as a broken app rather than as a wait.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w360dp-h800dp")
class ProfileSkeletonTest {

    @get:Rule val compose = createComposeRule()

    @Test
    fun `the skeleton stands where the profile will be`() {
        compose.mainClock.autoAdvance = false
        compose.setContent { ProfileSkeleton() }
        compose.mainClock.advanceTimeBy(16)

        compose.onNodeWithTag(ProfileTags.SKELETON).assertIsDisplayed()
        compose.onAllNodesWithTag(ProfileTags.SCREEN).assertCountEquals(0)
    }
}
