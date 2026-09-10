package com.bookween.feature.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.AnimatedBookLogo
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.TapTarget
import com.bookween.core.model.OnboardingStep
import com.bookween.tokens.BookweenPalette

object OnboardingTags {
    const val BACK = "onboarding:back"
    const val INDICATOR = "onboarding:indicator"
    const val HEADING = "onboarding:heading"
    const val SUBTITLE = "onboarding:subtitle"
    const val ERROR = "onboarding:error"
    const val SUBMIT = "onboarding:submit"
    const val CHIP = "onboarding:chip"
    const val COUNTER = "onboarding:counter"
}

/**
 * The frame all three onboarding steps share.
 *
 * A back arrow (absent on the first step, where there is nothing to go back
 * to), a three-segment indicator, a heading, a subtitle, the step's own
 * content, and an action pinned to the bottom.
 *
 * The action bar is sticky on the site's phone breakpoint and it is sticky
 * here: with sixteen language chips the button would otherwise be below the
 * fold on the one screen whose entire purpose is pressing it.
 */
@Composable
fun OnboardingShell(
    step: OnboardingStep,
    heading: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    /**
     * Non-null draws the SETTINGS chrome instead of the gate's: a titled bar
     * with a back arrow, no step indicator, no heading.
     *
     * Two entrances, one picker. Settings › Language and Settings › Interests
     * are the same chips a reader answered during sign-up, and a second copy
     * of them under a settings screen is how a seventeenth language ends up
     * in one of the two. What must not carry over is the gate's own
     * furniture — a three-step indicator on a settings screen is describing a
     * gate nobody is standing in.
     */
    settingsTitle: String? = null,
    action: @Composable () -> Unit,
    content: @Composable () -> Unit,
) {
    if (settingsTitle != null) {
        SettingsShell(settingsTitle, subtitle, modifier, onBack, action, content)
        return
    }
    Box(modifier = modifier.fillMaxSize().background(BookweenPalette.canvas)) {
    // The two background marks the site draws behind onboarding — the same
    // component as the auth screens', at the same few percent of opacity, and
    // drawing themselves as they do there. The app had neither, so the step
    // straight after sign-up looked like a different product from the sign-up
    // before it.
    AnimatedBookLogo(
        colour = BookweenPalette.text.copy(alpha = 0.06f),
        modifier = Modifier.align(Alignment.TopStart).padding(top = 48.dp)
            .size(width = 208.dp, height = 128.dp),
    )
    AnimatedBookLogo(
        colour = BookweenPalette.text.copy(alpha = 0.05f),
        modifier = Modifier.align(Alignment.BottomEnd).size(width = 208.dp, height = 160.dp),
    )
    Column(
        modifier = Modifier
            .fillMaxSize()
            .systemBarsPadding()
            .imePadding()
            // 16dp, and no width cap below — the same fix the auth shell
            // needed, and the same two measurements saying one thing: 375
            // minus 24 twice is 327, so on the design frame the cap did
            // nothing and on a 412dp phone it left 42dp of dead margin down
            // each side. Onboarding is the screen straight after sign-up;
            // the two must not disagree about how wide a phone is.
            .padding(horizontal = 16.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(modifier = Modifier.fillMaxWidth().weight(1f)) {
            Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                if (onBack != null) {
                    TapTarget(onBack, tag = OnboardingTags.BACK) {
                        Icon(
                            Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back to the previous step",
                            tint = BookweenPalette.text,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                } else {
                    // The site keeps the row's height with an invisible
                    // spacer, so the indicator does not jump between steps.
                    Spacer(modifier = Modifier.size(48.dp))
                }
                Spacer(modifier = Modifier.weight(1f))
                StepIndicator(step)
            }

            Spacer(modifier = Modifier.height(24.dp))
            BookweenLabel(
                heading, 24, BookweenPalette.text, FontWeight.W700,
                Modifier.testTag(OnboardingTags.HEADING), lineHeight = 32,
            )
            Spacer(modifier = Modifier.height(10.dp))
            BookweenLabel(
                subtitle, 14, BookweenPalette.textSecondary,
                modifier = Modifier.testTag(OnboardingTags.SUBTITLE), lineHeight = 20,
            )
            Spacer(modifier = Modifier.height(28.dp))
            Column(modifier = Modifier.fillMaxWidth().weight(1f).verticalScroll(rememberScrollState())) {
                content()
            }
        }
        Column(
            modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
        ) { action() }
    }
    }
}

/** The same picker under a settings header: a bar, a line, the chips, Save. */
@Composable
private fun SettingsShell(
    title: String,
    subtitle: String,
    modifier: Modifier,
    onBack: (() -> Unit)?,
    action: @Composable () -> Unit,
    content: @Composable () -> Unit,
) {
    Column(modifier = modifier.fillMaxSize().background(BookweenPalette.canvas)) {
        Column(modifier = Modifier.fillMaxWidth().background(BookweenPalette.chrome)) {
            Row(
                modifier = Modifier
                    .statusBarsPadding()
                    .fillMaxWidth()
                    .height(52.dp)
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                TapTarget(onBack ?: {}, tag = OnboardingTags.BACK) {
                    BookweenLabel(
                        "←", 18, BookweenPalette.text, FontWeight.W600,
                        modifier = Modifier.semantics { contentDescription = "Go back" },
                    )
                }
                BookweenLabel(title, 17, BookweenPalette.text, FontWeight.W700, Modifier.weight(1f))
            }
            Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
        }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .imePadding()
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 24.dp)
                .navigationBarsPadding(),
        ) {
            BookweenLabel(
                subtitle, 13, BookweenPalette.textMuted, lineHeight = 20,
                modifier = Modifier.testTag(OnboardingTags.SUBTITLE),
            )
            Spacer(modifier = Modifier.height(16.dp))
            Column(
                modifier = Modifier.fillMaxWidth().weight(1f).verticalScroll(rememberScrollState()),
            ) { content() }
            Spacer(modifier = Modifier.height(16.dp))
            action()
        }
    }
}

/**
 * Three pills: done, here, still to come.
 *
 * 6dp tall; the current one is 24dp wide and accent, a finished one is 6dp and
 * accent, an unvisited one is 6dp and border.
 */
@Composable
private fun StepIndicator(step: OnboardingStep) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.testTag(OnboardingTags.INDICATOR),
    ) {
        for (entry in OnboardingStep.entries) {
            val here = entry == step
            val done = entry.ordinal < step.ordinal
            Box(
                modifier = Modifier
                    .height(6.dp)
                    .width(if (here) 24.dp else 6.dp)
                    .clip(RoundedCornerShape(percent = 50))
                    .background(if (here || done) BookweenPalette.accent else BookweenPalette.border)
                    .testTag("${OnboardingTags.INDICATOR}:${entry.key}${if (here) ":active" else ""}"),
            )
        }
    }
}

/** The one error line each step shows, under its content. */
@Composable
fun OnboardingError(text: String?) {
    if (text == null) return
    BookweenLabel(
        text, 12, BookweenPalette.error,
        modifier = Modifier.fillMaxWidth().testTag(OnboardingTags.ERROR),
    )
}
