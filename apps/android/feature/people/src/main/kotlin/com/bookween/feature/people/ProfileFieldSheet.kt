package com.bookween.feature.people

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.tokens.BookweenPalette

/** Which of your own fields is open. */
enum class ProfileField(val title: String) {
    PHOTO("Profile Photo"),
    BIO("Bio"),
    LOCATION("Location"),
}

object ProfileSheetTags {
    const val SHEET = "profile:sheet"
    const val PICK_PHOTO = "profile:sheet:pick-photo"
    const val REMOVE_PHOTO = "profile:sheet:remove-photo"
    const val BIO_FIELD = "profile:sheet:bio"
    const val REMOVE_BIO = "profile:sheet:remove-bio"
    const val SAVE = "profile:sheet:save"
    const val ERROR = "profile:sheet:error"
}

/** The site's own cap on the one-line header bio. `about` is the long one. */
internal const val MAX_BIO = 500

/**
 * Tap-to-edit for your own profile.
 *
 * There is no "Edit profile" button on either layout, and that is the
 * founder's direction, written into `reader-profile.tsx`: "you tap the thing
 * you want to change". Tapping your photo, your bio or your location opens
 * this with that field's own actions — Update Photo / Remove Photo, Edit Bio
 * / Remove Bio, Edit Location. The app had a button that went to Settings
 * instead, which is a control the site does not have.
 *
 * No "Remove Location". Location is one of the three answers onboarding
 * requires, so there is no state in which an account has none — the site
 * offers no way to clear it either.
 *
 * The web anchors this as a dialog; a phone gets the sheet, which is the
 * same thing in the shape the platform uses. What it contains and what it
 * can do is unchanged.
 */
@Composable
fun ProfileFieldSheet(
    field: ProfileField,
    /** The photo sheet shows the photo it is about, as the site's does. */
    name: String,
    image: String?,
    bio: String,
    busy: Boolean,
    error: String?,
    onDismiss: () -> Unit,
    onPickPhoto: () -> Unit,
    onRemovePhoto: () -> Unit,
    onSaveBio: (String) -> Unit,
    onEditLocation: () -> Unit,
) {
    var draft by remember(field) { mutableStateOf(bio) }

    BookweenBottomSheet(onDismiss = onDismiss, scrimLabel = "Close", tag = ProfileSheetTags.SHEET) {
        // No scroll of its own, and no horizontal padding of its own: the
        // sheet already scrolls its content and already pads it. A second
        // `verticalScroll` inside the first is measured with an infinite
        // height and crashes on the spot — which is what tapping your own bio
        // did until this line was deleted.
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            BookweenLabel(field.title, 18, BookweenPalette.text, FontWeight.W700)

            when (field) {
                ProfileField.PHOTO -> {
                    Box(
                        modifier = Modifier.fillMaxWidth(),
                        contentAlignment = Alignment.Center,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(80.dp)
                                .clip(CircleShape)
                                .background(BookweenPalette.surfaceHover),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (image != null) {
                                AsyncImage(
                                    model = image,
                                    contentDescription = name,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.size(80.dp).clip(CircleShape),
                                )
                            } else {
                                BookweenLabel(
                                    initialsOf(name), 24, BookweenPalette.textMuted, FontWeight.W600,
                                )
                            }
                        }
                    }
                    PrimaryButton(
                        label = "Update Photo",
                        busy = busy,
                        busyLabel = "Working…",
                        onClick = onPickPhoto,
                        tag = ProfileSheetTags.PICK_PHOTO,
                    )
                    // Only when there is one to remove.
                    if (image != null) {
                        Outlined("Remove Photo", busy, onRemovePhoto, ProfileSheetTags.REMOVE_PHOTO)
                    }
                }

                ProfileField.BIO -> {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 96.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(BookweenPalette.input)
                            .border(1.dp, BookweenPalette.border, RoundedCornerShape(12.dp))
                            .padding(12.dp),
                    ) {
                        if (draft.isEmpty()) {
                            BookweenLabel(
                                "Tell readers a little about yourself",
                                14, BookweenPalette.textMuted,
                            )
                        }
                        BasicTextField(
                            value = draft,
                            // The cap is enforced here rather than trimmed on
                            // save, so a writer sees where the limit is
                            // instead of losing the end of a sentence.
                            onValueChange = { if (it.length <= MAX_BIO) draft = it },
                            textStyle = TextStyle(fontSize = 14.sp, color = BookweenPalette.text),
                            cursorBrush = SolidColor(BookweenPalette.accent),
                            modifier = Modifier.fillMaxWidth().testTag(ProfileSheetTags.BIO_FIELD),
                        )
                    }
                    BookweenLabel(
                        "${draft.length} / $MAX_BIO",
                        12, BookweenPalette.textMuted,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    PrimaryButton(
                        label = "Update Bio",
                        busy = busy,
                        busyLabel = "Saving…",
                        // Nothing to save is not a save: the site disables it
                        // until the text actually differs.
                        enabled = draft.trim() != bio,
                        onClick = { onSaveBio(draft) },
                        tag = ProfileSheetTags.SAVE,
                    )
                    if (bio.isNotBlank()) {
                        // "" clears it server-side, which is what Remove sends.
                        Outlined("Remove Bio", busy, { onSaveBio("") }, ProfileSheetTags.REMOVE_BIO)
                    }
                }

                ProfileField.LOCATION -> {
                    BookweenLabel(
                        "Choose the country and region shown on your profile.",
                        13, BookweenPalette.textMuted, lineHeight = 19,
                    )
                    PrimaryButton(
                        label = "Update Location",
                        busy = busy,
                        onClick = onEditLocation,
                        tag = ProfileSheetTags.SAVE,
                    )
                }
            }

            error?.let {
                BookweenLabel(
                    it, 12, BookweenPalette.error,
                    modifier = Modifier.fillMaxWidth().testTag(ProfileSheetTags.ERROR),
                )
            }
        }
    }
}

@Composable
private fun Outlined(label: String, busy: Boolean, onClick: () -> Unit, tag: String) {
    BookweenLabel(
        label, 14, if (busy) BookweenPalette.textMuted else BookweenPalette.error, FontWeight.W600,
        modifier = Modifier
            .fillMaxWidth()
            .height(44.dp)
            .clip(RoundedCornerShape(8.dp))
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(8.dp))
            .clickable(enabled = !busy, onClick = onClick)
            .testTag(tag)
            .padding(vertical = 12.dp),
        align = androidx.compose.ui.text.style.TextAlign.Center,
    )
}
