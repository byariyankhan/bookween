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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.tokens.BookweenPalette

object SupportTags {
    const val HELP = "help:screen"
    const val ABOUT = "about:screen"
    const val FEEDBACK = "feedback:screen"
    const val FEEDBACK_FIELD = "feedback:field"
    const val FEEDBACK_SUBMIT = "feedback:submit"
    const val FEEDBACK_DONE = "feedback:done"
    const val FEEDBACK_ERROR = "feedback:error"
    const val EMAIL_SUPPORT = "help:email"
    fun faq(index: Int) = "help:faq:$index"
}

/**
 * The FAQ list, in the site's own words.
 *
 * `lib/faqs.ts` carries these two and says why they live in one place: they
 * were copied into a mobile page and a desktop page, which is how the same
 * question comes to have two answers.
 */
private val FAQS = listOf(
    "How do I write an article?" to
        "To write an article, tap the plus (+) icon in the main tab bar or visit your Writer " +
        "Studio on desktop. Draft, preview, and hit publish.",
    "How does monetization work?" to
        "Eligible verified publishers can apply for monetization. Once approved, your earnings " +
        "and withdrawal options will appear in Monetization.",
)

/** Help & Support — `help-page.tsx`: the FAQ accordion, then Email Support. */
@Composable
fun HelpScreen(
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onEmailSupport: () -> Unit = {},
) {
    var open by remember { mutableIntStateOf(0) }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(SupportTags.HELP),
    ) {
        AccountHeader("Help & Support", onBack)
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
        ) {
            BookweenLabel(
                "FREQUENTLY ASKED QUESTIONS", 11, BookweenPalette.textMuted, FontWeight.W600,
                modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 20.dp, bottom = 8.dp),
            )
            FAQS.forEachIndexed { index, (question, answer) ->
                val isOpen = open == index
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { open = if (isOpen) -1 else index }
                        .testTag(SupportTags.faq(index)),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp)
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                    ) {
                        BookweenLabel(
                            question, 14, BookweenPalette.text, FontWeight.W500,
                            modifier = Modifier.weight(1f), lineHeight = 20,
                        )
                        BookweenLabel(if (isOpen) "⌃" else "⌄", 12, BookweenPalette.textMuted)
                    }
                    if (isOpen) {
                        BookweenLabel(
                            answer, 13, BookweenPalette.textMuted, lineHeight = 20,
                            modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp),
                        )
                    }
                    Rule()
                }
            }

            BookweenLabel(
                "CONTACT US", 11, BookweenPalette.textMuted, FontWeight.W600,
                modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 20.dp, bottom = 8.dp),
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp)
                    .clickable(onClick = onEmailSupport)
                    .padding(horizontal = 16.dp)
                    .testTag(SupportTags.EMAIL_SUPPORT),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Icon(
                    painter = painterResource(BookweenIcons.envelope),
                    contentDescription = null,
                    tint = BookweenPalette.text,
                    modifier = Modifier.size(20.dp),
                )
                BookweenLabel("Email Support", 14, BookweenPalette.text, modifier = Modifier.weight(1f))
                Icon(
                    painter = painterResource(BookweenIcons.chevronRight),
                    contentDescription = null,
                    tint = BookweenPalette.textMuted,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

/** One section of About Bookween: a heading (or none) and its paragraphs. */
private data class AboutSection(val heading: String?, val paragraphs: List<String>)

/**
 * About Bookween — `about-bookween-content.tsx`, word for word.
 *
 * The founder's own writing about what the product is for, which is why it is
 * carried rather than summarised: a paraphrase of this page would be the app
 * saying something the site does not.
 */
private val ABOUT = listOf(
    AboutSection(
        null,
        listOf(
            "Bookween is a social publishing platform designed for people who believe ideas deserve more than a few seconds of attention.",
            "We are building a space for long-form writing, thoughtful discussion, professional insight, literature, research, analysis, storytelling, and ideas worth spending time with.",
            "Our goal is simple: respect the reader's time and give credible voices a place to be heard.",
        ),
    ),
    AboutSection(
        "A different pace",
        listOf(
            "Most social platforms are designed around speed. Short posts, endless scrolling, constant notifications, and rapid engagement make it easy to consume more while remembering less.",
            "Bookween takes a different approach. We believe meaningful ideas need space to develop, readers deserve substance, and publishing should carry responsibility.",
            "That is why Bookween is built around deeper reading rather than endless short-form consumption.",
        ),
    ),
    AboutSection(
        "Joining is open. Publishing is earned.",
        listOf(
            "Anyone can create a Bookween account. Readers can discover articles, follow people, save writing, participate in discussions, and build a personalized reading experience.",
            "Publishing works differently. To publish on Bookween, a member must first be approved in at least one recognized Bookween verification category.",
            "This creates an important distinction: joining Bookween is open. Publishing on Bookween is earned.",
        ),
    ),
    AboutSection(
        "Verification gives context",
        listOf(
            "Bookween does not rely on one generic verification checkmark. Verification tells readers why a person has been verified.",
            "A member may be verified as an: Author, Journalist, Researcher or Academic, Educator, Physician or Medical Professional, Lawyer, Business Leader or Entrepreneur, Engineer, Software Developer, Video Editor, Designer, Photographer, Filmmaker, Marketing or Media Professional.",
            "Additional categories may be introduced as Bookween grows.",
            "Each category has its own verification standards based on relevant work, professional background, credentials, portfolio, publications, established standing, or other appropriate evidence.",
            "Verification cannot simply be purchased. A verification badge also does not mean Bookween endorses every statement or opinion made by that member. It means the member has been reviewed for the category represented by the badge.",
        ),
    ),
    AboutSection(
        "Long-form by design",
        listOf(
            "Bookween is intentionally a long-form platform. We want writers to develop ideas rather than compress everything into a few sentences designed to win a moment of attention.",
            "Current publishing standards require substantial written content, alongside quality, originality, and platform standards.",
            "The purpose is not to make writing unnecessarily long. The purpose is to create an environment where publishing requires thought, effort, and substance.",
        ),
    ),
    AboutSection(
        "Attention has value",
        listOf(
            "Bookween is designed around the value of attention. We want readers to discover: thoughtful writing, knowledgeable perspectives, credible professionals, original ideas, literature and storytelling, research and analysis, and subjects worth exploring deeply.",
            "Our recommendation systems are intended to help people discover relevant writing and voices rather than simply maximize compulsive scrolling.",
            "Your attention should be respected, not exploited.",
        ),
    ),
    AboutSection(
        "A body of thought",
        listOf(
            "Bookween can also become a place where professionals demonstrate not only what they do, but how they think.",
            "A verified video editor may write about storytelling and pacing. A physician may explain developments in medicine. An entrepreneur may share lessons from building a company. A researcher may make complex ideas accessible. A photographer may discuss visual storytelling.",
            "Over time, a Bookween profile can become a body of thought, professional credibility, and published work that exists alongside a traditional portfolio or professional profile.",
        ),
    ),
    AboutSection(
        "Standards apply to everyone",
        listOf(
            "Verification alone does not exempt anyone from Bookween's standards. Published content remains subject to our safety, publishing, copyright, and community policies.",
            "Bookween may use automated systems and human review to help identify content that violates platform rules. Where pre-publication moderation applies, content can remain private while required checks are completed.",
        ),
    ),
)

/** The five the page sets apart, above and below a rule. */
private val PRINCIPLES = listOf(
    "Depth over noise.",
    "Credibility over popularity.",
    "Thought over reaction.",
    "Reading over scrolling.",
    "Trust over vanity badges.",
)

@Composable
fun AboutScreen(modifier: Modifier = Modifier, onBack: () -> Unit = {}) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(SupportTags.ABOUT),
    ) {
        AccountHeader("About Bookween", onBack)
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 20.dp, bottom = 40.dp),
            verticalArrangement = Arrangement.spacedBy(28.dp),
        ) {
            BookweenLabel(
                "Ideas deserve more than a few seconds of attention.",
                14, BookweenPalette.text, FontWeight.W600, lineHeight = 22,
            )
            for (section in ABOUT) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    section.heading?.let {
                        BookweenLabel(it, 18, BookweenPalette.text, FontWeight.W700, lineHeight = 24)
                    }
                    for (paragraph in section.paragraphs) {
                        BookweenLabel(paragraph, 14, BookweenPalette.textMuted, lineHeight = 24)
                    }
                }
            }
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Rule()
                for (principle in PRINCIPLES) {
                    BookweenLabel(
                        principle, 15, BookweenPalette.text, FontWeight.W600,
                        modifier = Modifier.padding(vertical = 2.dp),
                    )
                }
                Rule()
            }
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                BookweenLabel(
                    "Bookween is being built around these principles.",
                    14, BookweenPalette.textMuted, lineHeight = 24,
                )
                BookweenLabel(
                    "Bookween is still evolving. As the platform grows, we plan to continue " +
                        "improving publishing, verification, discovery, moderation, professional " +
                        "identity, and the overall reading experience while preserving the " +
                        "principle at the center of the product: people's time and attention " +
                        "have value.",
                    14, BookweenPalette.textMuted, lineHeight = 24,
                )
            }
        }
    }
}

/** Which of the two forms this is. `POST /api/support-tickets` takes the type. */
enum class FeedbackKind(
    val type: String,
    val title: String,
    val intro: String,
    val label: String,
    val placeholder: String,
    val note: String,
    val submit: String,
    val doneTitle: String,
    val doneBody: String,
) {
    FEATURE(
        type = "feature",
        title = "Request a Feature",
        intro = "Have an idea that could make Bookween better? Tell us what you'd like to see and " +
            "how it would improve your experience.",
        label = "What would you like us to build?",
        placeholder = "Describe the feature, how you would use it, and why it would be useful...",
        note = "The more context you provide, the easier it is for us to understand the idea.",
        submit = "Submit Request",
        doneTitle = "Request submitted",
        doneBody = "Thanks for helping shape Bookween. We'll review your suggestion and consider " +
            "it as we plan future improvements.",
    ),
    PROBLEM(
        type = "problem",
        title = "Report a Problem",
        intro = "Found something that isn't working as expected? Tell us what happened and where " +
            "you noticed it. Clear details help us investigate and fix issues faster.",
        label = "What went wrong?",
        placeholder = "Describe the problem, what you were trying to do, and what happened instead...",
        note = "Please don't include passwords, verification codes, or other sensitive information.",
        submit = "Submit Report",
        doneTitle = "Report submitted",
        doneBody = "Thanks — our team will look into it and usually replies within 3-5 business days.",
    ),
}

/**
 * Request a Feature and Report a Problem — one form, two sets of words, the
 * same `POST /api/support-tickets` the site's form posts to.
 *
 * The success screen only ever shows once the server actually accepted the
 * ticket, which is the site's own rule for this form.
 */
@Composable
fun FeedbackScreen(
    kind: FeedbackKind,
    modifier: Modifier = Modifier,
    busy: Boolean = false,
    done: Boolean = false,
    error: String? = null,
    onBack: () -> Unit = {},
    onSubmit: (String) -> Unit = {},
    onHome: () -> Unit = {},
) {
    var message by remember { mutableStateOf("") }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(SupportTags.FEEDBACK),
    ) {
        AccountHeader(kind.title, onBack)

        if (done) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 32.dp)
                    .padding(top = 80.dp)
                    .testTag(SupportTags.FEEDBACK_DONE),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(
                    modifier = Modifier
                        .size(88.dp)
                        .clip(CircleShape)
                        .background(BookweenPalette.accent),
                    contentAlignment = Alignment.Center,
                ) {
                    BookweenLabel("✓", 36, BookweenPalette.accentContrast, FontWeight.W700)
                }
                BookweenLabel(
                    kind.doneTitle, 24, BookweenPalette.text, FontWeight.W700,
                    modifier = Modifier.padding(top = 32.dp),
                )
                BookweenLabel(
                    kind.doneBody, 14, BookweenPalette.textMuted, lineHeight = 20,
                    align = androidx.compose.ui.text.style.TextAlign.Center,
                    modifier = Modifier.padding(top = 16.dp),
                )
                Box(modifier = Modifier.padding(top = 40.dp)) {
                    PrimaryButton("Back to Home", onClick = onHome)
                }
            }
            return@Column
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 20.dp, bottom = 32.dp),
        ) {
            BookweenLabel(kind.intro, 13, BookweenPalette.textMuted, lineHeight = 20)
            BookweenLabel(
                kind.label, 12, BookweenPalette.textMuted, FontWeight.W600,
                modifier = Modifier.padding(top = 24.dp),
            )
            Box(modifier = Modifier.padding(top = 8.dp)) {
                TextArea(
                    value = message,
                    onValueChange = { message = it },
                    placeholder = kind.placeholder,
                    // The endpoint's own cap, applied as you type rather than
                    // trimmed on send.
                    maxLength = 2000,
                    tag = SupportTags.FEEDBACK_FIELD,
                    minHeight = 160.dp,
                )
            }
            BookweenLabel(
                kind.note, 12, BookweenPalette.textMuted, lineHeight = 18,
                modifier = Modifier.padding(top = 20.dp),
            )
            error?.let {
                BookweenLabel(
                    it, 12, BookweenPalette.error,
                    modifier = Modifier.padding(top = 12.dp).testTag(SupportTags.FEEDBACK_ERROR),
                )
            }
            Box(modifier = Modifier.padding(top = 20.dp)) {
                PrimaryButton(
                    kind.submit,
                    busy = busy,
                    busyLabel = "Submitting…",
                    enabled = message.isNotBlank(),
                    onClick = { onSubmit(message.trim()) },
                    tag = SupportTags.FEEDBACK_SUBMIT,
                )
            }
        }
    }
}

@Composable
private fun Rule() {
    Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
}
