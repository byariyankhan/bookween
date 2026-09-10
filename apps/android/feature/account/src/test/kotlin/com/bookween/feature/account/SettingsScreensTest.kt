package com.bookween.feature.account

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.bookween.core.network.BlockedUserDto
import com.bookween.core.network.PolicyDto
import com.bookween.core.network.PolicyLinkDto
import com.bookween.core.network.PolicySectionDto
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertNull

/**
 * The settings hub and the screens its rows land on.
 *
 * Robolectric's default display is 320x470 at density 1, which is narrower and
 * shorter than any phone this ships to; a seventeen-row list on it puts most
 * of the rows off-screen and a scroll that pushes one behind the header makes
 * a tap land somewhere else. `w360dp-h800dp` is the smallest real phone.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w360dp-h800dp")
class SettingsScreensTest {

    @get:Rule val compose = createComposeRule()

    private val settings = SettingsState(
        name = "আরিয়ান খান",
        email = "ariyanfiles@gmail.com",
        languages = listOf("bengali", "english"),
        interests = listOf("history", "geography"),
    )

    // ---- the hub -----------------------------------------------------------

    @Test
    fun `the hub draws the site's four groups`() {
        compose.setContent { SettingsScreen(settings) }

        compose.onNodeWithText("Settings").assertIsDisplayed()
        for (group in listOf("ACCOUNT", "PREFERENCES", "PRIVACY & SECURITY", "POLICIES & STANDARDS")) {
            compose.onNodeWithText(group).performScrollTo().assertIsDisplayed()
        }
    }

    @Test
    fun `every row the site's hub has, this one has`() {
        compose.setContent { SettingsScreen(settings) }

        val rows = listOf("profile", "email", "password", "language", "interests", "notifications", "blocked", "data-privacy")
        for (row in rows) {
            compose.onNodeWithTag(AccountTags.row(row)).performScrollTo().assertIsDisplayed()
        }
        // …and one per written document: four under Privacy & Security, eight
        // under Policies & Standards. Ten of them are the rows that used to
        // open a browser.
        for ((key, _) in PRIVACY_POLICY_ROWS + POLICY_ROWS) {
            compose.onNodeWithTag(AccountTags.policy(key)).performScrollTo().assertIsDisplayed()
        }
    }

    @Test
    fun `the hub carries no control the site's hub does not`() {
        compose.setContent { SettingsScreen(settings) }

        // Log out lives in the account menu and "Your devices" in Data &
        // Privacy. Both were on this screen before, and neither is on the
        // site's.
        compose.onAllNodesWithText("Sign out").assertCountEquals(0)
        compose.onAllNodesWithText("Log out").assertCountEquals(0)
        compose.onAllNodesWithText("Your devices").assertCountEquals(0)
    }

    @Test
    fun `the rows show what the reader has answered`() {
        compose.setContent { SettingsScreen(settings) }

        compose.onNodeWithText("আরিয়ান খান").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("ari********@gmail.com").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("********").performScrollTo().assertIsDisplayed()
        // The short names, without the bracketed English the chip list carries.
        compose.onNodeWithText("বাংলা, English").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("2 selected").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a row waiting on the profile says nothing rather than Not set`() {
        // Null is "the request has not answered"; empty is "you have chosen
        // none". Printing "Not set" for the first is a statement about the
        // account that nothing has established.
        assertEquals("…", languageLabel(null))
        assertEquals("Not set", languageLabel(emptyList()))
        assertEquals("…", interestsLabel(null))
        assertEquals("Not set", interestsLabel(emptyList()))
    }

    @Test
    fun `the address is masked with at least three asterisks`() {
        assertEquals("ari********@gmail.com", maskEmail("ariyanfiles@gmail.com"))
        // A two-letter local part would otherwise be published nearly whole.
        assertEquals("ab***@x.com", maskEmail("ab@x.com"))
        assertEquals("not-an-address", maskEmail("not-an-address"))
    }

    @Test
    fun `a policy row asks for that policy, not for the one above it`() {
        var opened: String? = null
        compose.setContent { SettingsScreen(settings, onPolicy = { opened = it }) }

        compose.onNodeWithTag(AccountTags.policy("moderation")).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals("moderation", opened)
    }

    // ---- one policy --------------------------------------------------------

    private val policy = PolicyDto(
        key = "moderation",
        route = "/policies/moderation",
        title = "Moderation Policy",
        updated = "24 August 2026",
        description = "How reports are decided.",
        intro = listOf("Every report is read by a person."),
        sections = listOf(
            PolicySectionDto(
                heading = "What happens to a report",
                paragraphs = listOf("See the [Community Guidelines](/policies/community-guidelines) for the rules themselves."),
                bullets = listOf("Removed content is removed for everyone."),
            ),
        ),
        closing = "A decision is always explained.",
        related = listOf(
            PolicyLinkDto("communityGuidelines", "/policies/community-guidelines", "Community Guidelines"),
        ),
    )

    @Test
    fun `a policy shows its own title, its own date and its sections`() {
        compose.setContent { PolicyScreen(policy) }

        // Twice on purpose: the header bar and the document's own heading,
        // which is what the site's page draws too.
        compose.onAllNodesWithText("Moderation Policy").assertCountEquals(2)
        // Per document. One date for all twelve would be a lie about eleven.
        compose.onNodeWithText("Last updated: 24 August 2026").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Every report is read by a person.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("What happens to a report").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Removed content is removed for everyone.").performScrollTo()
            .assertIsDisplayed()
        compose.onNodeWithText("A decision is always explained.").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `an inline link reads as its label, never as its markdown`() {
        compose.setContent { PolicyScreen(policy) }

        compose.onNodeWithText(
            "See the Community Guidelines for the rules themselves.",
        ).performScrollTo().assertIsDisplayed()
        assertEquals(
            "Read the Terms of Service and the Privacy Policy.",
            plainText("Read the [Terms of Service](/terms) and the [Privacy Policy](/privacy)."),
        )
    }

    @Test
    fun `a related policy is asked for by its path, which is what the endpoint takes`() {
        var opened: String? = null
        compose.setContent { PolicyScreen(policy, onRelated = { opened = it }) }

        compose.onNodeWithTag(AccountTags.related("communityGuidelines")).performScrollTo()
            .performClick()
        compose.waitForIdle()

        // Not "communityGuidelines": a route carries the slug, and the app
        // navigates by route.
        assertEquals("community-guidelines", opened)
    }

    @Test
    fun `a policy that could not be loaded says so instead of showing an empty page`() {
        compose.setContent { PolicyScreen(null, error = "This policy could not be loaded.") }

        compose.onNodeWithText("This policy could not be loaded.").assertIsDisplayed()
    }

    // ---- blocked users -----------------------------------------------------

    private val blocked = BlockedUserDto(
        id = "u2",
        name = "Someone Else",
        image = null,
        code = "someoneelse7",
        blockedAt = "2026-09-04T10:00:00.000Z",
    )

    @Test
    fun `an empty block list explains what blocking does`() {
        compose.setContent { BlockedUsersScreen(emptyList()) }

        compose.onNodeWithTag(AccountTags.BLOCKED_EMPTY).assertIsDisplayed()
    }

    @Test
    fun `a blocked person shows when they were blocked, and can be unblocked`() {
        var unblocked: BlockedUserDto? = null
        compose.setContent {
            BlockedUsersScreen(listOf(blocked), onUnblock = { unblocked = it })
        }

        compose.onNodeWithText("Someone Else").assertIsDisplayed()
        compose.onNodeWithText("Blocked 4 Sept 2026").assertIsDisplayed()
        compose.onNodeWithTag(AccountTags.unblock("u2")).performClick()
        compose.waitForIdle()

        assertEquals("u2", unblocked?.id)
    }

    @Test
    fun `unblocking is refused while one is already in flight`() {
        var unblocked: BlockedUserDto? = null
        compose.setContent {
            BlockedUsersScreen(listOf(blocked), busyId = "u2", onUnblock = { unblocked = it })
        }

        compose.onNodeWithTag(AccountTags.unblock("u2")).performClick()
        compose.waitForIdle()

        assertNull(unblocked, "a second unblock was accepted while the first was running")
    }

    // ---- email and password ------------------------------------------------

    @Test
    fun `sending a code needs a real address and the current password`() {
        compose.setContent {
            AccountSecurityScreen(AccountSecurityState(currentEmail = "ariyanfiles@gmail.com"))
        }

        compose.onNodeWithTag(AccountTags.EMAIL_SEND).performScrollTo().assertIsNotEnabled()
    }

    @Test
    fun `with both, the code can be sent`() {
        compose.setContent {
            AccountSecurityScreen(
                AccountSecurityState(
                    currentEmail = "ariyanfiles@gmail.com",
                    newEmail = "new@bookween.com",
                    emailPassword = "hunter22",
                ),
            )
        }

        compose.onNodeWithTag(AccountTags.EMAIL_SEND).performScrollTo().assertIsEnabled()
    }

    @Test
    fun `the address being left is not offered as the address to change to`() {
        compose.setContent {
            AccountSecurityScreen(
                AccountSecurityState(
                    currentEmail = "ariyanfiles@gmail.com",
                    newEmail = "ARIYANFILES@gmail.com",
                    emailPassword = "hunter22",
                ),
            )
        }

        compose.onNodeWithTag(AccountTags.EMAIL_SEND).performScrollTo().assertIsNotEnabled()
    }

    @Test
    fun `the address being changed to is not claimed to have received anything`() {
        compose.setContent {
            AccountSecurityScreen(
                AccountSecurityState(stage = EmailStage.VERIFY, newEmail = "new@bookween.com"),
            )
        }

        // "If X can be used" rather than "we sent a code to X": the request
        // answers the same either way, so that this cannot be used to ask the
        // site who already has an account.
        compose.onNodeWithText(
            "If new@bookween.com can be used, a 7-digit code is on its way there. " +
                "It expires in 15 minutes.",
        ).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a password that does not match its confirmation cannot be submitted`() {
        compose.setContent {
            AccountSecurityScreen(
                AccountSecurityState(
                    currentPassword = "hunter22",
                    newPassword = "a-long-enough-one",
                    confirmPassword = "a-long-enough-two",
                ),
            )
        }

        compose.onNodeWithText("Passwords don't match.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(AccountTags.PASSWORD_SAVE).performScrollTo().assertIsNotEnabled()
    }

    @Test
    fun `a new password shorter than the server's minimum cannot be submitted`() {
        compose.setContent {
            AccountSecurityScreen(
                AccountSecurityState(
                    currentPassword = "hunter22",
                    newPassword = "short",
                    confirmPassword = "short",
                ),
            )
        }

        compose.onNodeWithTag(AccountTags.PASSWORD_SAVE).performScrollTo().assertIsNotEnabled()
    }

    // ---- data and privacy --------------------------------------------------

    @Test
    fun `deleting is refused with nothing typed`() {
        compose.setContent { DataPrivacyScreen(DeleteAccountState()) }

        compose.onNodeWithTag(AccountTags.DELETE_SUBMIT).performScrollTo().assertIsNotEnabled()
    }

    @Test
    fun `deleting is refused when the word is not the word`() {
        compose.setContent {
            DataPrivacyScreen(DeleteAccountState(password = "hunter22", confirm = "delete"))
        }

        // Lowercase is not the word. The site compares exactly, and so does this.
        compose.onNodeWithTag(AccountTags.DELETE_SUBMIT).performScrollTo().assertIsNotEnabled()
    }

    @Test
    fun `deleting is offered once the password and the word are both there`() {
        compose.setContent {
            DataPrivacyScreen(DeleteAccountState(password = "hunter22", confirm = "DELETE"))
        }

        compose.onNodeWithTag(AccountTags.DELETE_SUBMIT).performScrollTo().assertIsEnabled()
    }

    @Test
    fun `the devices screen is reachable from the data controls`() {
        var devices = false
        compose.setContent {
            DataPrivacyScreen(DeleteAccountState(), onDevices = { devices = true })
        }

        compose.onNodeWithTag(AccountTags.DEVICES).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals(true, devices)
    }

    // ---- notifications, which used to be a section of one long screen ------

    @Test
    fun `a switch reads as being told, not as being suppressed`() {
        compose.setContent { NotificationPreferencesScreen(muted = listOf("like")) }

        compose.onNodeWithContentDescription("Likes, off").performScrollTo().assertIsDisplayed()
        compose.onNodeWithContentDescription("New followers, on").performScrollTo()
            .assertIsDisplayed()
    }

    @Test
    fun `what cannot be switched off is named`() {
        compose.setContent { NotificationPreferencesScreen(muted = emptyList()) }

        compose.onNodeWithText(
            "Decisions about your account always come through — verification results, " +
                "moderation outcomes and anything that affects your earnings can't be turned off.",
        ).performScrollTo().assertIsDisplayed()
    }

    // ---- edit profile ------------------------------------------------------

    @Test
    fun `edit profile shows what is stored and refuses half a name`() {
        compose.setContent {
            EditProfileScreen(
                EditProfileState(
                    firstName = "আরিয়ান",
                    lastName = "",
                    bio = "Writes about rivers.",
                    place = "Dhaka, Bangladesh",
                ),
            )
        }

        compose.onNodeWithText("Writes about rivers.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Dhaka, Bangladesh").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(AccountTags.PROFILE_SAVE).performScrollTo().assertIsNotEnabled()
    }

    @Test
    fun `a name splits into two fields the way the site's form does`() {
        assertEquals("আরিয়ান" to "খান", splitName("আরিয়ান খান"))
        assertEquals("Ariyan" to "Khan Chowdhury", splitName("Ariyan Khan Chowdhury"))
        assertEquals("Prince" to "", splitName("Prince"))
        assertEquals("" to "", splitName("   "))
    }
}
