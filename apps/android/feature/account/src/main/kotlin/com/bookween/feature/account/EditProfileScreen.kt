package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenField
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.tokens.BookweenPalette

/** Everything Edit Profile is holding. */
data class EditProfileState(
    val firstName: String = "",
    val lastName: String = "",
    val bio: String = "",
    val about: String = "",
    val image: String? = null,
    /** "Dhaka, Bangladesh" once the profile answers; null while it has not. */
    val place: String? = null,
    val uploadingPhoto: Boolean = false,
    val saving: Boolean = false,
    val saved: Boolean = false,
    val error: String? = null,
)

/**
 * Edit Profile — `/settings/profile`, field for field.
 *
 * Photo, first and last name, location, bio and about, saved together on one
 * button. The name goes through Better-Auth's own `update-user` and everything
 * else through the profile PATCH, which is what the site's form does too and
 * why it can send both in one press.
 *
 * The location is a ROW here rather than the site's two inline selects: the
 * app already has the country/region picker as a screen — the third onboarding
 * step — and reaching it from a row costs one tap and no second copy of a
 * picker that has a search field, a bottom sheet and diacritic folding in it.
 * That is the one difference from the web form, and it is written down in the
 * README's table rather than left to be discovered.
 */
@Composable
fun EditProfileScreen(
    state: EditProfileState,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onPhoto: () -> Unit = {},
    onFirstName: (String) -> Unit = {},
    onLastName: (String) -> Unit = {},
    onLocation: () -> Unit = {},
    onBio: (String) -> Unit = {},
    onAbout: (String) -> Unit = {},
    onSave: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.PROFILE),
    ) {
        AccountHeader("Edit Profile", onBack)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 32.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(72.dp)
                        .clip(CircleShape)
                        .background(BookweenPalette.accent.copy(alpha = 0.35f)),
                    contentAlignment = Alignment.Center,
                ) {
                    if (state.image != null) {
                        AsyncImage(
                            model = state.image,
                            contentDescription = null,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.size(72.dp).clip(CircleShape),
                        )
                    } else {
                        BookweenLabel(
                            initialsOf("${state.firstName} ${state.lastName}"),
                            22, BookweenPalette.text, FontWeight.W600,
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .height(36.dp)
                        .clip(RoundedCornerShape(percent = 50))
                        .background(BookweenPalette.accent)
                        .clickable(enabled = !state.uploadingPhoto, onClick = onPhoto)
                        .padding(horizontal = 16.dp)
                        .testTag(AccountTags.PROFILE_PHOTO),
                    contentAlignment = Alignment.Center,
                ) {
                    BookweenLabel(
                        if (state.uploadingPhoto) "Uploading…" else "Change Photo",
                        12, BookweenPalette.accentContrast, FontWeight.W500,
                    )
                }
            }

            BookweenField(
                label = "First Name",
                value = state.firstName,
                onValueChange = onFirstName,
                tag = AccountTags.PROFILE_FIRST,
            )
            BookweenField(
                label = "Last Name",
                value = state.lastName,
                onValueChange = onLastName,
                tag = AccountTags.PROFILE_LAST,
            )

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                FieldLabel("Location")
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(BookweenPalette.input)
                        .border(1.dp, BookweenPalette.border, RoundedCornerShape(10.dp))
                        .clickable(onClick = onLocation)
                        .padding(horizontal = 16.dp)
                        .testTag(AccountTags.row("location")),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    BookweenLabel(
                        state.place ?: "Add location",
                        14,
                        if (state.place != null) BookweenPalette.text else BookweenPalette.textMuted,
                        modifier = Modifier.weight(1f),
                        maxLines = 1,
                    )
                    BookweenLabel("›", 16, BookweenPalette.textMuted, FontWeight.W600)
                }
            }

            FieldLabel("Bio")
            TextArea(
                value = state.bio,
                onValueChange = onBio,
                placeholder = "Tell readers a little about yourself",
                maxLength = MAX_BIO,
                tag = AccountTags.PROFILE_BIO,
                minHeight = 72.dp,
            )

            FieldLabel("About")
            BookweenLabel(
                "A detailed introduction shown on your profile's About tab — your story, " +
                    "your work, what you write about.",
                11, BookweenPalette.textMuted, lineHeight = 16,
            )
            TextArea(
                value = state.about,
                onValueChange = onAbout,
                placeholder = "Write a detailed introduction about yourself",
                maxLength = MAX_ABOUT,
                tag = AccountTags.PROFILE_ABOUT,
            )

            state.error?.let {
                BookweenLabel(
                    it, 12, BookweenPalette.error, lineHeight = 18,
                    modifier = Modifier.testTag(AccountTags.PROFILE_ERROR),
                )
            }
            if (state.saved) {
                BookweenLabel(
                    "Profile updated",
                    12,
                    BookweenPalette.online,
                    modifier = Modifier.testTag(AccountTags.PROFILE_SAVED),
                )
            }
            PrimaryButton(
                label = "Save Changes",
                busyLabel = "Saving…",
                busy = state.saving,
                // The site's own condition: a name is required, and half a
                // name is not one.
                enabled = state.firstName.isNotBlank() && state.lastName.isNotBlank(),
                onClick = onSave,
                tag = AccountTags.PROFILE_SAVE,
            )
        }
    }
}

/** The server's own caps, refused with a sentence if exceeded. */
internal const val MAX_BIO = 500
internal const val MAX_ABOUT = 3000
