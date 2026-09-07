export type PolicySection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type PolicyDocument = {
  title: string;
  /**
   * When THIS document last changed, as the reader is told.
   *
   * Per document, not one date for all twelve. It used to be a single
   * hardcoded string in legal-page.tsx, which meant editing one policy left
   * the other eleven claiming a change they had not had — and, worse, left
   * the edited one claiming a date that was now a lie. A reader deciding
   * whether they have already read the current terms depends on this being
   * a fact. Move the date on the document you actually edited, and only
   * that one.
   */
  updated: string;
  description: string;
  intro: string[];
  sections: PolicySection[];
  related: PolicyKey[];
  closing?: string;
};

export type PolicyKey =
  | "terms"
  | "privacy"
  | "dataControls"
  | "security"
  | "verification"
  | "communityGuidelines"
  | "publishingStandards"
  | "moderation"
  | "copyright"
  | "appeals"
  | "advertising"
  | "monetization";

export const policyRoutes = {
  terms: "/terms",
  privacy: "/privacy",
  dataControls: "/data-controls",
  security: "/security",
  verification: "/policies/verification",
  communityGuidelines: "/policies/community-guidelines",
  publishingStandards: "/policies/publishing-standards",
  moderation: "/policies/moderation",
  copyright: "/policies/copyright",
  appeals: "/policies/appeals",
  advertising: "/policies/advertising",
  monetization: "/policies/monetization",
} as const satisfies Record<PolicyKey, string>;

export const policyDocuments: Record<PolicyKey, PolicyDocument> = {
  terms: {
    title: "Terms of Service",
    updated: "24 August 2026",
    description: "Read the terms governing accounts, publishing, verification, content and use of Bookween.",
    intro: ["Welcome to Bookween. By creating an account, accessing, or using Bookween, you agree to these Terms of Service."],
    sections: [
      { heading: "1. About Bookween", paragraphs: ["Bookween is a text-first social publishing network built around thoughtful reading, credible publishing, and meaningful discussion.", "Anyone may create an account and participate as a reader. Publishing is reserved for members who hold at least one active Bookween verification.", "Learn more in our [Verification Policy](/policies/verification) and [Content & Publishing Standards](/policies/publishing-standards)."] },
      { heading: "2. Your Account", paragraphs: ["You are responsible for maintaining accurate account information and protecting your login credentials.", "You may not impersonate another person or organization, intentionally misrepresent your identity or professional credentials, sell or improperly transfer your account, or use deceptive automation to manipulate Bookween.", "Account activity must also follow our [Community Guidelines](/policies/community-guidelines)."] },
      { heading: "3. Publishing Access", paragraphs: ["Creating an account does not automatically grant publishing access.", "Publishing becomes available when a member is approved in at least one supported Bookween verification category.", "If all active verifications associated with an account expire, are suspended, or are revoked, Bookween may suspend future publishing access.", "Existing legitimate articles do not necessarily disappear solely because publishing access is suspended, although content or accounts may still be moderated for other policy violations.", "See the [Verification Policy](/policies/verification)."] },
      { heading: "4. Verification", paragraphs: ["Bookween uses category-specific verification.", "A verification badge indicates the category for which a member has been reviewed, such as Author, Physician, Lawyer, Researcher, Video Editor, Designer, or another recognized category.", "Verification cannot be purchased.", "Verification confirms that Bookween reviewed the member according to the criteria for that category. It does not mean Bookween endorses every claim, article, opinion, product, service, or professional recommendation made by that member.", "Bookween may request re-verification or revoke verification where evidence becomes inaccurate, misleading, expired, fraudulent, or no longer satisfies Bookween standards.", "See our full [Verification Policy](/policies/verification)."] },
      { heading: "5. Publishing Standards", paragraphs: ["Bookween is designed for substantive long-form publishing.", "Articles must comply with current publishing requirements, including applicable minimum article length, title limits, originality standards, quality expectations, and formatting rules.", "Current standard publishing requirements include:"], bullets: ["Minimum article length: 4,000 characters.", "Article title length: 74-100 characters.", "Bookween may update or introduce category-specific requirements as the platform evolves."] },
      { heading: "6. Content Rules", paragraphs: ["You may not use Bookween to publish or distribute sexually explicit or pornographic material, sexual exploitation, content exploiting minors, serious threats, targeted harassment, scams, malicious software, deliberate impersonation, illegal material, or content created primarily to bypass moderation systems.", "Sensitive subjects may be discussed in legitimate educational, scientific, medical, historical, journalistic, literary, or public-interest contexts where the content itself is not exploitative or pornographic.", "See our [Community Guidelines](/policies/community-guidelines) and [Moderation Policy](/policies/moderation)."] },
      { heading: "7. Your Content", paragraphs: ["You retain ownership of original content you create.", "By publishing content on Bookween, you grant Bookween a non-exclusive worldwide licence to host, store, process, reproduce, format, display, distribute, and technically deliver that content as necessary to operate, secure, promote, and improve Bookween.", "This licence does not transfer ownership of your work to Bookween.", "Copyright rules are explained in the [Copyright & Intellectual Property Policy](/policies/copyright)."] },
      { heading: "8. Professional Content", paragraphs: ["Verification of a professional identity does not turn every Bookween article into individualized professional advice.", "Readers should not automatically treat content as personal medical, legal, financial, or other professional advice merely because the writer holds a corresponding verification badge. Publishers remain responsible for their statements."] },
      { heading: "9. Social Features", paragraphs: ["Bookween may provide comments, replies, reactions, follows, bookmarks, messaging, sharing, and other social features.", "These features may not be used for harassment, manipulation, spam, scams, artificial engagement, or unauthorized access."] },
      { heading: "10. Moderation", paragraphs: ["Bookween may use automated systems and human review to enforce platform policies.", "Content may remain private or pending while required moderation checks are completed.", "Bookween may limit distribution, reject publication, remove content, suspend publishing, suspend verification, restrict an account, or terminate an account where appropriate.", "See the [Moderation Policy](/policies/moderation) and [Appeals & Enforcement Policy](/policies/appeals)."] },
      { heading: "11. Intellectual Property", paragraphs: ["You must have the necessary rights or lawful basis to publish material on Bookween.", "Do not publish copyrighted works belonging to others without permission or another lawful basis.", "See [Copyright & Intellectual Property Policy](/policies/copyright)."] },
      { heading: "12. Privacy", paragraphs: ["Use of Bookween is also governed by our [Privacy Policy](/privacy).", "You can learn about user-facing privacy choices in [Your Data & Controls](/data-controls)."] },
      { heading: "13. Platform Integrity", paragraphs: ["You may not attempt to bypass authentication or authorization, access another person's private information, exploit Bookween infrastructure without authorization, circumvent verification or moderation systems, artificially manipulate engagement, or interfere with normal platform operation.", "Authorized security concerns should be reported through Bookween's support/reporting channels. See [Security](/security)."] },
      { heading: "14. Advertising", paragraphs: ["Bookween may introduce advertising, promoted content, sponsorships, or other commercial formats.", "Paid promotion must not be presented as organic editorial content. Verification cannot be purchased through advertising.", "See [Advertising & Sponsored Content Policy](/policies/advertising)."] },
      { heading: "15. Suspension and Termination", paragraphs: ["Bookween may restrict, suspend, or terminate accounts or publishing privileges where necessary to enforce platform rules, protect users, comply with law, or preserve platform integrity.", "Where appropriate, users may appeal eligible decisions under our [Appeals & Enforcement Policy](/policies/appeals)."] },
      { heading: "16. Service Availability", paragraphs: ["Bookween works to provide a reliable service, but uninterrupted availability cannot be guaranteed. Features may evolve, be replaced, temporarily become unavailable, or be discontinued."] },
      { heading: "17. No Guarantee of Reach", paragraphs: ["Publishing access does not guarantee views, followers, search rankings, recommendation placement, engagement, or monetization."] },
      { heading: "18. Limitation of Liability", paragraphs: ["To the extent permitted by applicable law, Bookween is not responsible for indirect, incidental, consequential, or special losses resulting from use of the service, user-generated content, interactions between users, or temporary service interruptions.", "Nothing in these Terms excludes rights that cannot legally be excluded."] },
      { heading: "19. Changes to These Terms", paragraphs: ["Bookween may update these Terms as the platform, services, or applicable legal requirements evolve. Material changes may be communicated through Bookween or other appropriate means."] },
      { heading: "20. Contact", paragraphs: ["For questions regarding these Terms, use [Bookween Help & Support](/help)."] },
    ],
    related: ["privacy", "verification", "communityGuidelines", "publishingStandards", "moderation"],
  },
  privacy: {
    title: "Privacy Policy",
    updated: "24 August 2026",
    description: "Learn how Bookween handles account, activity, verification and privacy information.",
    intro: ["Bookween respects your privacy and is committed to handling personal information responsibly and transparently.", "This Privacy Policy describes the types of information Bookween may process, why it may be processed, when it may be shared, and what choices may be available to users."],
    sections: [
      { heading: "Information You Provide", paragraphs: ["Information may include:"], bullets: ["Name and account information", "Email address", "Date of birth", "Gender where provided", "Location", "Profile information", "Language and interest preferences", "Published content", "Comments and interactions", "Private messages", "Verification applications", "Professional information and supporting evidence", "Information submitted to Bookween Support"] },
      { heading: "Verification Information", paragraphs: ["When applying for verification, you may provide evidence relating to your profession, work, portfolio, publications, credentials, professional registration, institutional affiliation, or established standing.", "Verification evidence is used to evaluate eligibility, prevent fraud, maintain verification integrity, conduct re-verification, and handle appeals.", "Verification documents are not automatically public. Only verification information intended for public display, such as verification category, badge, or approved professional information, should appear publicly.", "See our [Verification Policy](/policies/verification)."] },
      { heading: "Information Collected Through Use", paragraphs: ["Bookween may process technical and activity data such as:"], bullets: ["IP address", "Browser/device information", "Operating system", "Login and session activity", "Pages and articles viewed", "Reading progress", "Search activity", "Reactions", "Comments", "Saves/bookmarks", "Follows", "Referral information", "Error/performance information", "Security events"] },
      { heading: "How Information Is Used", paragraphs: ["Information may be used to:"], bullets: ["Operate Bookween", "Authenticate users", "Protect accounts", "Process verification", "Enable publishing", "Personalize feeds and recommendations", "Improve search and discovery", "Deliver messages and notifications", "Prevent spam, fraud, impersonation, and abuse", "Moderate content", "Investigate reports", "Improve platform reliability and features", "Meet applicable legal obligations"] },
      { heading: "Content Moderation", paragraphs: ["Bookween may use automated systems, trusted service providers, and human reviewers to assist with moderation.", "Submitted content may remain private while moderation is pending.", "Moderation may involve processing article text, uploaded images, links, profile information, comments, or relevant activity required to evaluate a policy concern.", "See the [Moderation Policy](/policies/moderation)."] },
      { heading: "Public Information", paragraphs: ["Information you intentionally make public may include:"], bullets: ["Display name", "Profile image", "Biography", "Verification category", "Public professional information", "Published articles", "Comments", "Public interactions", "Public follower/following information where supported", "Public pages and articles may be indexed by search engines."] },
      { heading: "Private Messages", paragraphs: ["Private messages are not public content.", "Bookween may process message data as technically necessary to deliver messages, secure the service, detect abuse, investigate properly reported activity, or comply with applicable legal requirements."] },
      { heading: "Personalization", paragraphs: ["Bookween may use interests, language, location, follows, reading behaviour, saves, interactions, and other relevant signals to personalize recommendations and discovery.", "See [Your Data & Controls](/data-controls)."] },
      { heading: "Cookies and Similar Technologies", paragraphs: ["Bookween may use cookies or similar technologies for authentication, session management, security, preferences, analytics, and performance.", "Where legally required, appropriate choices should be provided for non-essential tracking."] },
      { heading: "Service Providers", paragraphs: ["Bookween may rely on infrastructure, storage, email, moderation, analytics, security, monitoring, and other technology providers.", "Providers should receive only the information reasonably necessary to perform their services and are expected to process it according to applicable contractual and legal requirements."] },
      { heading: "Advertising", paragraphs: ["If Bookween uses advertising, information may be processed to deliver, limit, secure, or measure advertising in accordance with applicable law.", "Bookween does not provide advertisers access to private messages or private verification documents merely because advertising exists on the platform.", "See [Advertising & Sponsored Content Policy](/policies/advertising)."] },
      { heading: "Legal and Safety Disclosures", paragraphs: ["Information may be disclosed when reasonably necessary to comply with applicable law, respond to valid legal process, investigate serious abuse, protect users, protect Bookween, or enforce platform rules."] },
      { heading: "Data Security", paragraphs: ["Bookween uses technical and organizational safeguards designed to reduce unauthorized access, misuse, alteration, disclosure, or loss.", "No online service can guarantee absolute security. See [Security](/security)."] },
      { heading: "Retention", paragraphs: ["Different categories of information may be retained for different periods based on account operation, verification integrity, fraud prevention, dispute handling, security, backup cycles, and legal obligations."] },
      { heading: "Account Deletion", paragraphs: ["Users may request account deletion. Bookween may delete, anonymize, or otherwise remove associated personal information where appropriate, subject to legal, security, fraud-prevention, dispute, and backup-retention requirements."] },
      { heading: "Privacy Rights", paragraphs: ["Depending on applicable law and user location, rights may include access, correction, deletion, objection, restriction, portability, or withdrawal of consent. Identity verification may be required before completing certain privacy requests."] },
      { heading: "International Processing", paragraphs: ["Bookween may use infrastructure or providers operating in different countries. Where required by law, appropriate safeguards should be used for international transfers."] },
      { heading: "Children", paragraphs: ["Bookween should not knowingly process personal information from users below the applicable minimum digital-consent age in violation of law."] },
      { heading: "Third-Party Links", paragraphs: ["Bookween content may link to third-party websites. Bookween is not responsible for the privacy or security practices of external services."] },
      { heading: "Changes", paragraphs: ["This policy may be updated as Bookween evolves. Material changes may be communicated through appropriate Bookween channels."] },
      { heading: "Contact", paragraphs: ["Privacy questions and requests can be submitted through [Bookween Help & Support](/help)."] },
    ],
    related: ["dataControls", "security", "terms", "moderation", "verification"],
  },
  dataControls: {
    title: "Your Data & Controls",
    updated: "24 August 2026",
    description: "Learn about the settings and choices that shape your Bookween account and reading experience.",
    intro: ["Bookween gives you control over key information used to shape your account and reading experience.", "For the full legal privacy disclosure, read our [Privacy Policy](/privacy)."],
    sections: [
      { heading: "Profile Information", paragraphs: ["Manage information such as your profile photo, biography, location, and other editable profile details through account settings where available.", "Remember that information intentionally displayed on your public profile may be visible to anyone."] },
      { heading: "Interests", paragraphs: ["Your selected interests help Bookween personalize discovery and recommendations. You can update your interests as your reading preferences change."] },
      { heading: "Languages", paragraphs: ["Your language preferences help Bookween understand which articles and writers may be relevant to you."] },
      { heading: "Location", paragraphs: ["Location may be used to improve regional relevance and discovery. Only information intentionally made public should appear on your public profile."] },
      { heading: "Reading & Recommendation Signals", paragraphs: ["Bookween may use reading activity, follows, saves, interactions, interests, and related signals to improve recommendations. Where personalization controls are provided, they should be accessible from account settings."] },
      { heading: "Published Content", paragraphs: ["Articles and comments you publish may be publicly visible and may be indexed by search engines. Deleting content may remove it from normal public display, although limited records may remain where required for backups, security, disputes, or legal compliance."] },
      { heading: "Verification Data", paragraphs: ["Verification applications may contain information not intended for public display. Public verification details should be limited to approved badge/category information and any professional details the product intentionally exposes. See [Verification Policy](/policies/verification)."] },
      { heading: "Messages", paragraphs: ["Private messages are not part of your public profile. See the [Privacy Policy](/privacy) for information about how private communications may be processed."] },
      { heading: "Account & Data Requests", paragraphs: ["Where available, you may request access to, correction of, or deletion of personal information associated with your account. Use [Bookween Help & Support](/help) for requests that are not available directly in Settings."] },
      { heading: "Delete Account", paragraphs: ["Account deletion should be available through the appropriate account settings or support process. Explain the consequences clearly before deletion is confirmed."] },
      { heading: "Security", paragraphs: ["Protecting your account is part of protecting your data. See [Security](/security)."] },
    ],
    related: ["privacy", "security", "verification"],
    closing: "Your information should work for your experience, not against it.",
  },
  security: {
    title: "Security",
    updated: "24 August 2026",
    description: "Learn how Bookween approaches account safety, verification evidence and security reporting.",
    intro: ["Bookween is built around trust, and account security is part of that trust.", "This page explains the security practices users should understand without exposing sensitive infrastructure details."],
    sections: [
      { heading: "Protect Your Account", paragraphs: ["Use a strong password that you do not reuse on other services. Never share passwords or email verification codes. Bookween staff should never need your password."] },
      { heading: "Email Verification", paragraphs: ["Bookween requires email verification as part of account setup. Verification helps reduce abuse and confirms that an account can receive important account and security messages."] },
      { heading: "Sessions and Devices", paragraphs: ["Where session-management controls are available, users should be able to review or terminate active sessions. If you suspect unauthorized access, change your password and secure your email account immediately."] },
      { heading: "Suspicious Activity", paragraphs: ["Report suspicious account behaviour, impersonation, unexpected login activity, or possible security issues through Bookween Help & Support.", "Use [Report a Problem](/help/report-problem) to contact Bookween about an issue."] },
      { heading: "Verification Security", paragraphs: ["Professional verification evidence may contain sensitive information. Such evidence should not be publicly displayed unless specifically intended for public verification details. See [Verification Policy](/policies/verification) and [Privacy Policy](/privacy)."] },
      { heading: "Platform Security", paragraphs: ["Bookween uses technical and organizational safeguards designed to reduce unauthorized access, abuse, and misuse."] },
      { heading: "Security Research", paragraphs: ["If you believe you have discovered a security vulnerability affecting Bookween, report it privately through Bookween Support. Do not access private user data, disrupt the service, or publicly disclose sensitive details before Bookween has had a reasonable opportunity to investigate."] },
      { heading: "Security Limitations", paragraphs: ["No internet service can guarantee absolute security. Bookween continuously reviews and improves security practices as the platform evolves."] },
    ],
    related: ["privacy", "dataControls", "terms"],
  },
  verification: {
    title: "Verification Policy",
    updated: "24 August 2026",
    description: "Learn how Bookween verifies authors, professionals and other eligible publishers.",
    intro: ["Bookween does not use verification simply to show that an account exists.", "Verification explains why a person has been recognized by Bookween in a specific professional, creative, academic, or established category.", "Publishing on Bookween is reserved for members with at least one active verification."],
    sections: [
      { heading: "Why Verification Exists", paragraphs: ["Bookween values the time of readers. We do not want publishing access to become automatic merely because someone created an account. Verification creates a baseline layer of accountability and context around the people publishing on Bookween."] },
      { heading: "Category-Based Verification", paragraphs: ["Bookween verification is category-specific. Examples may include:"], bullets: ["Author", "Journalist", "Researcher / Academic", "Educator", "Physician / Medical Professional", "Lawyer", "Business Leader / Entrepreneur", "Engineer", "Software Developer", "Video Editor", "Designer", "Photographer", "Filmmaker", "Marketing / Media Professional", "Additional categories may be introduced over time."] },
      { heading: "What a Badge Means", paragraphs: ["A verification badge means Bookween reviewed a member according to the requirements of that specific category.", "It does not mean:"], bullets: ["Bookween endorses every opinion of the member.", "Every article written by the member is fact-checked by Bookween.", "The member is guaranteed to remain verified forever.", "The badge can be purchased.", "The badge provides immunity from moderation."] },
      { heading: "Publishing Access", paragraphs: ["A user with at least one active verified category may publish. If the user has no active verification, publishing remains unavailable. A member with several verified categories still receives the same underlying publishing permission."] },
      { heading: "Multiple Verifications", paragraphs: ["A member may qualify for multiple categories. For example, a person may be verified as both a Physician and an Author. The interface may display a primary verification badge beside the member's name while additional verified categories appear on the profile."] },
      { heading: "Verification Evidence", paragraphs: ["Evidence depends on category and may include:"], bullets: ["Professional credentials", "Professional registration", "Portfolio", "Published work", "Employment or institutional affiliation", "Business records", "Professional history", "Publicly verifiable evidence", "Bookween editorial review", "Other evidence relevant to the category"] },
      { heading: "Author Verification", paragraphs: ["Author verification may require editorial judgment because authorship does not always rely on a formal licence. Bookween may consider:"], bullets: ["Writing quality", "Body of work", "Originality", "Published work", "Reputation", "Subject depth", "Reader value", "Demonstrated authorship"] },
      { heading: "Professional Verification", paragraphs: ["Licensed or regulated professions may require evidence appropriate to the profession. Bookween may request updated evidence or re-verification where credentials expire or circumstances change."] },
      { heading: "Verification Cannot Be Purchased", paragraphs: ["Payment, advertising spend, subscriptions, business relationships, or popularity do not guarantee verification."] },
      { heading: "Application Review", paragraphs: ["Applications may be approved, rejected, returned for more information, or placed under additional review. Bookween may request additional evidence before making a decision."] },
      { heading: "Reverification", paragraphs: ["Verification may require periodic re-review. Bookween may request new evidence where:"], bullets: ["A credential expires.", "Professional status changes.", "Previously supplied information becomes outdated.", "Fraud or misrepresentation is suspected.", "Verification standards materially change."] },
      { heading: "Suspension or Revocation", paragraphs: ["Verification may be suspended or revoked for:"], bullets: ["False evidence", "Misrepresentation", "Impersonation", "Serious policy violations", "Fraud", "Expired or invalid credentials", "Attempts to sell or transfer verification", "Other conduct undermining verification integrity"] },
      { heading: "Verification and Moderation", paragraphs: ["Verified users remain subject to [Community Guidelines](/policies/community-guidelines), [Content & Publishing Standards](/policies/publishing-standards), and [Moderation Policy](/policies/moderation)."] },
      { heading: "Appeals", paragraphs: ["Eligible verification decisions may be appealed under the [Appeals & Enforcement Policy](/policies/appeals)."] },
      { heading: "Privacy", paragraphs: ["Verification evidence is handled according to the [Privacy Policy](/privacy)."] },
    ],
    related: ["publishingStandards", "communityGuidelines", "moderation", "appeals", "privacy"],
    closing: "Verification is not a reward for popularity. It is context for trust.",
  },
  communityGuidelines: {
    title: "Community Guidelines",
    updated: "24 August 2026",
    description: "The standards for respectful participation, discussion and interaction on Bookween.",
    intro: ["Bookween is designed for thoughtful publishing and meaningful discussion.", "These guidelines apply to readers, publishers, comments, messages, profiles, and other social interactions."],
    sections: [
      { heading: "Be Respectful", paragraphs: ["Disagreement is allowed. Harassment, credible threats, targeted intimidation, sustained abuse, or attempts to drive another person off the platform through coordinated harassment are not."] },
      { heading: "Be Authentic", paragraphs: ["Do not impersonate another person or organization. Do not misrepresent professional credentials or verification evidence."] },
      { heading: "Protect Privacy", paragraphs: ["Do not expose another person's private or sensitive information without a legitimate lawful basis. Do not use Bookween to threaten, blackmail, or dox people."] },
      { heading: "No Sexual Exploitation or Explicit Pornography", paragraphs: ["Bookween does not allow sexually explicit pornographic content or sexual exploitation. Any content involving sexual exploitation of minors is treated as a severe violation.", "Legitimate educational, medical, historical, journalistic, or literary discussion may be permitted when the presentation itself is not exploitative. See [Content & Publishing Standards](/policies/publishing-standards)."] },
      { heading: "No Serious Threats or Illegal Abuse", paragraphs: ["Do not use Bookween to facilitate serious violence, criminal exploitation, fraud, malware, phishing, trafficking, or other serious illegal activity."] },
      { heading: "No Hate or Dehumanizing Abuse", paragraphs: ["Bookween does not permit targeted hateful or dehumanizing attacks against people based on protected characteristics where prohibited by platform policy or applicable law. Good-faith discussion of politics, religion, history, law, culture, or controversial ideas is not automatically prohibited merely because people disagree strongly."] },
      { heading: "No Spam or Manipulation", paragraphs: ["Do not:"], bullets: ["Flood comments or messages.", "Operate deceptive promotional campaigns.", "Artificially manipulate follows, reactions, comments, or views.", "Coordinate fake engagement.", "Use misleading links or scams.", "Mass-generate low-value content to game distribution."] },
      { heading: "Constructive Discussion", paragraphs: ["Criticize ideas without turning disagreement into personal abuse. Bookween should reward substance, not outrage for its own sake."] },
      { heading: "Reporting", paragraphs: ["Use Bookween's reporting tools when content or behaviour appears to violate these guidelines. Reporting does not guarantee removal. Reports are evaluated according to Bookween policies."] },
      { heading: "Enforcement", paragraphs: ["Violations may result in content restrictions, warnings, publishing restrictions, verification suspension, account restrictions, or account termination. See [Moderation Policy](/policies/moderation) and [Appeals & Enforcement Policy](/policies/appeals)."] },
    ],
    related: ["publishingStandards", "moderation", "appeals"],
    closing: "Strong ideas are welcome. Bad-faith abuse is not.",
  },
  publishingStandards: {
    title: "Content & Publishing Standards",
    updated: "24 August 2026",
    description: "Learn the quality, originality and long-form standards for publishing on Bookween.",
    intro: ["Bookween is not built to maximize the number of posts.", "It is built to make reading worth the time it requires."],
    sections: [
      { heading: "Who Can Publish", paragraphs: ["Publishing is available only to members with at least one active Bookween verification. See [Verification Policy](/policies/verification)."] },
      { heading: "Long-Form Standard", paragraphs: ["Bookween is a long-form platform. Current standard publishing requirements include:"], bullets: ["Minimum article length: 4,000 characters.", "Title length: 74-100 characters.", "Bookween may introduce category-specific rules or exceptions where appropriate."] },
      { heading: "Substance Over Filler", paragraphs: ["Meeting the character minimum does not guarantee publication quality. Articles should provide genuine substance, analysis, storytelling, knowledge, experience, argument, or perspective. Content written primarily to inflate length or manipulate platform requirements may be restricted."] },
      { heading: "Originality", paragraphs: ["Publishers should contribute original work or properly attributed material. Plagiarism, unauthorized copying, content spinning, and mass-produced low-value material are not acceptable.", "AI tools may assist a writer, but publishers remain responsible for originality, accuracy, rights, and quality. Mass-generated filler designed to bypass Bookween standards may be treated as spam."] },
      { heading: "Accuracy and Responsibility", paragraphs: ["Bookween encourages publishers to distinguish:"], bullets: ["Fact", "Opinion", "Analysis", "Personal experience", "Speculation", "Where appropriate, writers should cite reliable sources or explain the basis of significant factual claims.", "Verification does not mean Bookween fact-checks every article."] },
      { heading: "Sensitive Subjects", paragraphs: ["Sex, violence, health, crime, war, politics, religion, and other sensitive topics may be discussed where there is legitimate educational, journalistic, scientific, historical, literary, or public-interest value. Explicit pornography, sexual exploitation, and other prohibited material remain disallowed."] },
      { heading: "Professional Topics", paragraphs: ["Verified professionals remain responsible for their content. A professional badge does not convert general content into personalized medical, legal, financial, or other professional advice."] },
      { heading: "Promotional Content", paragraphs: ["Reasonable references to a publisher's work, company, portfolio, product, or professional services may be permitted where relevant. Bookween should not become a spam directory.", "Pure advertisement disguised as an article may be restricted or required to follow sponsorship/advertising rules. See [Advertising & Sponsored Content Policy](/policies/advertising)."] },
      { heading: "Copyright", paragraphs: ["Publish only material you own, have permission to use, or have another lawful basis to use. See [Copyright & Intellectual Property Policy](/policies/copyright)."] },
      { heading: "Editing and Corrections", paragraphs: ["Publishers should correct meaningful errors where appropriate. Bookween may preserve technical records of edits for integrity, moderation, legal, or security purposes even if public version history is not exposed."] },
      { heading: "Distribution", paragraphs: ["Publishing does not guarantee recommendation, search ranking, visibility, or engagement."] },
      { heading: "Enforcement", paragraphs: ["Content that violates these standards may be held for review, rejected, limited, removed, or subjected to other enforcement. See [Moderation Policy](/policies/moderation) and [Appeals & Enforcement Policy](/policies/appeals)."] },
    ],
    related: ["verification", "communityGuidelines", "moderation", "copyright", "advertising"],
  },
  moderation: {
    title: "Moderation Policy",
    updated: "24 August 2026",
    description: "Learn how Bookween reviews content and enforces platform safety and publishing standards.",
    intro: ["Bookween moderates content to protect readers, publishers, platform integrity, and the quality of the publishing environment."],
    sections: [
      { heading: "Private Before Approval", paragraphs: ["Where pre-publication moderation applies, a submitted article should remain private or pending moderation until required moderation checks are completed.", "Content should not briefly become public and then be removed after detection.", "The safer model is: Private -> Moderate -> Approve -> Public."] },
      { heading: "Automated Moderation", paragraphs: ["Bookween may use automated systems or trusted moderation providers to assist with analysis of:"], bullets: ["Text", "Images", "Links", "Spam patterns", "Safety signals", "Other relevant content attributes", "Automated decisions may use risk categories or confidence scores."] },
      { heading: "Human Review", paragraphs: ["Content may be escalated for human review where:"], bullets: ["Automated systems are uncertain.", "Context matters.", "A user appeals.", "A serious policy issue is suspected.", "Verification or professional context requires review."] },
      { heading: "Possible Decisions", paragraphs: ["SAFE: eligible for normal publication.", "REVIEW: remains private or restricted while reviewed.", "REJECTED: cannot be published in its submitted form.", "Other enforcement may apply depending on the violation."] },
      { heading: "Areas of Moderation", paragraphs: ["Moderation may address:"], bullets: ["Explicit sexual content", "Exploitation", "Threats and violence", "Harassment", "Hate", "Fraud", "Spam", "Impersonation", "Malicious links", "Copyright issues", "Platform manipulation", "Other policy violations"] },
      { heading: "Context Matters", paragraphs: ["Words alone are not always enough to determine intent. Educational, literary, historical, medical, scientific, or journalistic discussion of sensitive subjects may be treated differently from exploitative or pornographic content."] },
      { heading: "Severe Safety Issues", paragraphs: ["Some categories may require immediate restriction, preservation of relevant evidence, account action, or legally required reporting. Bookween will act according to applicable law and platform obligations.", "Bookween does not publish unnecessary operational details about detection methods that would make moderation easier to evade."] },
      { heading: "Verified Users Are Not Exempt", paragraphs: ["Verification does not provide immunity from moderation. A verified professional may have content restricted or verification suspended for policy violations."] },
      { heading: "Appeals", paragraphs: ["Where eligible, users may challenge moderation decisions under the [Appeals & Enforcement Policy](/policies/appeals)."] },
      { heading: "Privacy", paragraphs: ["Moderation-related data is handled under the [Privacy Policy](/privacy)."] },
    ],
    related: ["communityGuidelines", "publishingStandards", "verification", "appeals", "privacy"],
  },
  copyright: {
    title: "Copyright & Intellectual Property Policy",
    updated: "24 August 2026",
    description: "Learn how Bookween handles original work, copyright reports and intellectual-property concerns.",
    intro: ["Bookween respects the rights of writers, photographers, artists, publishers, businesses, and other rights holders."],
    sections: [
      { heading: "Your Work", paragraphs: ["You retain ownership of original content you create. Publishing on Bookween grants Bookween the limited licence described in the [Terms of Service](/terms) so the platform can host, display, distribute, and technically operate your content."] },
      { heading: "Only Publish What You Have the Right to Use", paragraphs: ["Do not upload or publish copyrighted text, photography, artwork, graphics, videos, trademarks, or other protected material unless:"], bullets: ["You own it.", "You have permission.", "A licence permits the use.", "Another lawful basis applies."] },
      { heading: "Attribution Is Not Always Permission", paragraphs: ["Naming the original creator does not automatically give you the legal right to reproduce their work."] },
      { heading: "Quotations and Commentary", paragraphs: ["Limited quotation, criticism, commentary, education, reporting, or similar use may be lawful in some circumstances depending on jurisdiction. Publishers are responsible for ensuring their use is lawful."] },
      { heading: "Copyright Reports", paragraphs: ["Rights holders who believe their work is being used improperly may submit a report through Bookween's reporting/support system. A useful report should identify:"], bullets: ["The copyrighted work.", "The allegedly infringing Bookween content.", "The reporter's relationship to the rights.", "Relevant supporting information.", "A means for Bookween to respond.", "Do not require sensitive information unless genuinely necessary."] },
      { heading: "Review and Removal", paragraphs: ["Bookween may restrict or remove content where a credible intellectual-property complaint is received. Bookween may request additional information from either party."] },
      { heading: "Repeat Abuse", paragraphs: ["Repeated intentional infringement may result in publishing restrictions, verification consequences, or account action."] },
      { heading: "False Claims", paragraphs: ["Do not knowingly submit fraudulent copyright complaints to silence lawful criticism or competition. Abuse of the reporting system may itself result in enforcement."] },
      { heading: "Bookween Intellectual Property", paragraphs: ["Bookween's name, logo, interface, branding, original software, and other proprietary assets may be protected by applicable intellectual-property law. Using Bookween does not transfer ownership of those assets."] },
      { heading: "Appeals", paragraphs: ["Eligible copyright-related enforcement may be reviewed through the [Appeals & Enforcement Policy](/policies/appeals)."] },
    ],
    related: ["terms", "publishingStandards", "appeals"],
  },
  appeals: {
    title: "Appeals & Enforcement Policy",
    updated: "24 August 2026",
    description: "Learn how Bookween handles policy enforcement and eligible requests for reconsideration.",
    intro: ["Bookween aims to apply platform rules consistently while recognizing that moderation and verification decisions can sometimes require reconsideration."],
    sections: [
      { heading: "Types of Enforcement", paragraphs: ["Depending on the issue, Bookween may:"], bullets: ["Warn a user.", "Hold content for review.", "Reject publication.", "Remove content.", "Limit distribution.", "Restrict comments or social features.", "Suspend publishing.", "Suspend or revoke verification.", "Temporarily restrict an account.", "Terminate an account."] },
      { heading: "Factors Considered", paragraphs: ["Bookween may consider:"], bullets: ["Severity", "Context", "Intent", "Repetition", "Harm", "Previous violations", "Verification integrity", "Risk to users", "Applicable legal obligations"] },
      { heading: "Notification", paragraphs: ["Where appropriate, Bookween should explain what action occurred, which policy was involved, and whether the decision can be appealed. Some information may be withheld where disclosure would create security, safety, privacy, fraud-prevention, or legal risks."] },
      { heading: "Appeals", paragraphs: ["Eligible users may submit an appeal using the available Bookween appeal/support flow. An appeal should explain why the decision should be reconsidered and may include relevant supporting evidence."] },
      { heading: "Review", paragraphs: ["Where practical, appeals should receive a fresh review rather than simply repeating the original automated decision. Additional information may be requested."] },
      { heading: "Possible Appeal Outcomes", paragraphs: ["An original decision may be upheld or modified. Content, verification, or publishing access may be restored, or additional review may be required."] },
      { heading: "Severe or Urgent Cases", paragraphs: ["Bookween may take immediate action without advance warning where necessary to address serious safety, fraud, legal, security, exploitation, or platform-integrity risks."] },
      { heading: "Repeated Violations", paragraphs: ["Repeated violations may result in progressively stronger enforcement."] },
      { heading: "Verification Appeals", paragraphs: ["Verification decisions should follow the standards described in the [Verification Policy](/policies/verification)."] },
      { heading: "Moderation Appeals", paragraphs: ["Content decisions should be read together with the [Moderation Policy](/policies/moderation) and [Content & Publishing Standards](/policies/publishing-standards)."] },
      { heading: "No Guaranteed Outcome", paragraphs: ["Submitting an appeal does not guarantee reversal."] },
    ],
    related: ["verification", "moderation", "communityGuidelines", "publishingStandards"],
    closing: "Trust requires standards. Fair standards require a way to challenge mistakes.",
  },
  advertising: {
    title: "Advertising & Sponsored Content Policy",
    updated: "24 August 2026",
    description: "Learn the standards for advertising, sponsorship and commercial content on Bookween.",
    intro: ["Bookween may support advertising, sponsorship, promoted content, or other commercial formats as the platform evolves.", "Commercial content should not undermine Bookween's trust model."],
    sections: [
      { heading: "Clear Identification", paragraphs: ["Paid advertising, promoted posts, and sponsored content must be clearly distinguishable from ordinary editorial content. Users should not have to guess whether something is paid promotion."] },
      { heading: "Verification Cannot Be Purchased", paragraphs: ["Advertising spend, sponsorship, payment, partnership, subscription, or commercial relationship does not guarantee Bookween verification. Verification decisions follow the [Verification Policy](/policies/verification)."] },
      { heading: "Sponsored Publisher Content", paragraphs: ["Where publishers receive compensation or another material benefit for promoting a product, service, organization, or campaign, appropriate disclosure may be required."] },
      { heading: "Advertising and Editorial Integrity", paragraphs: ["Advertisers do not receive the right to control independent Bookween verification or moderation decisions merely because they advertise on the platform."] },
      { heading: "Restricted Advertising", paragraphs: ["Bookween may restrict or prohibit advertisements or sponsored content involving categories that conflict with platform safety requirements, applicable law, advertiser-platform policies, or Bookween standards."] },
      { heading: "User Safety", paragraphs: ["Advertising must not be deliberately deceptive, fraudulent, malicious, or designed to trick users into unsafe actions."] },
      { heading: "Privacy", paragraphs: ["Advertising-related data processing must follow the [Privacy Policy](/privacy). Private messages and private verification evidence are not made available to advertisers merely because advertising is shown on Bookween."] },
      { heading: "Quality", paragraphs: ["Bookween may limit ad frequency or placement to protect reading quality and avoid overwhelming long-form content. Advertising should support the platform without turning the reading experience into an attention trap."] },
      { heading: "Sponsored Content and Publishing Standards", paragraphs: ["Sponsored articles remain subject to [Community Guidelines](/policies/community-guidelines), [Content & Publishing Standards](/policies/publishing-standards), and [Moderation Policy](/policies/moderation)."] },
    ],
    related: ["privacy", "verification", "communityGuidelines", "publishingStandards", "moderation", "monetization"],
    closing: "Commercial content should be visible as commercial content. Trust should never depend on guessing.",
  },
  monetization: {
    title: "Monetization Policy",
    updated: "24 August 2026",
    description: "How Bookween collects payments, records publisher earnings, and pays out — eligibility, thresholds, schedules, fees, and protections.",
    intro: [
      "Bookween's monetization system is designed to allow eligible verified publishers to earn from their writing, readership, memberships, advertising, and other approved monetization programs while Bookween centrally manages payment collection, accounting, fraud protection, refunds, adjustments, and payouts.",
    ],
    sections: [
      {
        heading: "1. Monetization Eligibility",
        paragraphs: [
          "Monetization is available only to eligible verified publishers on Bookween.",
          "Verification does not automatically guarantee access to monetization. Bookween may consider account standing, publishing activity, content quality, policy compliance, payment eligibility, financial verification, and other relevant factors before enabling, limiting, suspending, or revoking monetization features.",
          "See the [Verification Policy](/policies/verification) for how publisher verification works.",
        ],
      },
      {
        heading: "2. How Payments Work",
        paragraphs: ["All payments made through Bookween are collected by Bookween first.", "This may include:"],
        bullets: [
          "Publisher membership revenue",
          "Paid or premium content revenue",
          "Advertising revenue",
          "Platform bonuses or incentives",
          "Other eligible monetization programs introduced by Bookween",
        ],
      },
      {
        heading: "Payments Are Never Direct",
        paragraphs: [
          "Readers, advertisers, or other customers do not make direct payments to publishers through Bookween.",
          "After applicable fees, taxes, refunds, chargebacks, platform revenue share, and other necessary adjustments are calculated, the eligible publisher portion is credited to the publisher's Bookween earnings balance.",
        ],
      },
      {
        heading: "3. Publisher Earnings",
        paragraphs: ["Publisher earnings may come from multiple sources."],
        bullets: [
          "Membership Earnings — eligible revenue generated from memberships or premium access associated with a publisher.",
          "Advertising Earnings — eligible revenue attributed to advertising activity associated with a publisher's content.",
          "Bonuses and Adjustments — promotional incentives, rewards, corrections, or accounting adjustments made by Bookween.",
        ],
      },
      {
        heading: "One Publisher Balance",
        paragraphs: ["Eligible earnings from different monetization sources may contribute to the same publisher balance."],
      },
      {
        heading: "4. Earnings Status",
        paragraphs: ["Publisher earnings may appear in different states."],
        bullets: [
          "Pending Earnings — recently generated earnings that are still subject to validation, refunds, fraud review, chargebacks, or other clearing requirements. Pending earnings are not eligible for payout.",
          "Available Balance — cleared earnings that are eligible to count toward the minimum payout threshold.",
          "Paid Out — earnings that have already been successfully paid to the publisher.",
        ],
      },
      {
        heading: "5. Minimum Payout Threshold",
        paragraphs: [
          "The minimum payout threshold on Bookween is US $100 in Available Balance.",
          "A publisher becomes eligible for payout only when their Available Balance reaches or exceeds US $100.",
          "Pending earnings do not count toward the $100 payout threshold.",
          "If a publisher's Available Balance remains below $100 at the end of a payout period, the balance will automatically carry forward to the following month and will continue accumulating until the minimum payout threshold is reached.",
          "The publisher does not lose earnings simply because the threshold has not yet been reached.",
        ],
      },
      {
        heading: "6. Payout Schedule",
        paragraphs: [
          "Publisher earnings are paid during the 14th to 21st of the following month.",
          "For example: eligible earnings generated during January will be paid between February 14 and February 21, provided the publisher's Available Balance has reached at least US $100.",
          "Similarly:",
        ],
        bullets: [
          "February earnings are normally paid between March 14 and March 21.",
          "March earnings are normally paid between April 14 and April 21.",
          "The same monthly payout cycle continues throughout the year.",
        ],
      },
      {
        heading: "Carrying a Balance Forward",
        paragraphs: [
          "If the publisher's Available Balance is below $100 when a payout cycle is processed, no payout will be issued for that cycle. The balance will remain in the publisher's Bookween account and carry forward until the minimum threshold is reached.",
          "For example, if a publisher earns $45 in January, $30 in February, and $40 in March, their balance becomes $115. Because the balance did not reach $100 during the January or February payout cycles, no payout would be issued then. Once the eligible balance reaches $115 after March, the publisher would normally receive the eligible payout between April 14 and April 21.",
          "Payout processing may occasionally take longer because of weekends, banking delays, payment provider requirements, currency conversion, compliance reviews, security checks, or other circumstances outside Bookween's reasonable control.",
        ],
      },
      {
        heading: "7. Payout Verification",
        paragraphs: ["Before receiving a payout, a publisher may be required to provide information such as:"],
        bullets: [
          "Legal name",
          "Country of residence",
          "Valid payout details",
          "Identity information",
          "Tax-related information",
          "Professional or account verification",
          "Additional information required for regulatory or payment compliance",
        ],
      },
      {
        heading: "Incomplete Information",
        paragraphs: ["Bookween may delay or hold payouts if required information is incomplete, inaccurate, inconsistent, or requires further review."],
      },
      {
        heading: "8. Fees and Revenue Share",
        paragraphs: [
          "Bookween may apply platform fees or revenue-sharing arrangements to different monetization products.",
          "Applicable fees or revenue-sharing terms should be presented through the relevant monetization interface or terms.",
          "Publisher earnings may also be affected by:",
        ],
        bullets: [
          "Payment processing fees",
          "Currency conversion fees",
          "Taxes",
          "Refunds",
          "Chargebacks",
          "Banking or payout fees",
          "Other transaction-related costs",
        ],
      },
      {
        heading: "No Undisclosed Retroactive Fees",
        paragraphs: ["Bookween will not intentionally apply undisclosed retroactive fees to completed publisher earnings."],
      },
      {
        heading: "9. Membership Revenue",
        paragraphs: [
          "Payments for publisher memberships are collected by Bookween.",
          "After a membership transaction is successfully processed and applicable deductions are calculated, the eligible publisher share is credited to the publisher's Bookween earnings ledger.",
          "A membership transaction does not create a direct financial payment relationship between the reader and the publisher.",
          "The financial transaction is processed through Bookween, and the publisher receives their eligible earnings through Bookween's payout system.",
        ],
      },
      {
        heading: "10. Advertising Revenue",
        paragraphs: ["Advertising earnings may be calculated using factors such as:"],
        bullets: [
          "Eligible content performance",
          "Qualified views or impressions",
          "Ad delivery",
          "Audience geography",
          "Advertiser demand",
          "Platform advertising revenue",
          "Applicable Bookween revenue-sharing rules",
        ],
      },
      {
        heading: "What Does Not Count",
        paragraphs: [
          "A page load does not necessarily qualify as monetized activity.",
          "Artificial refreshes, invalid traffic, automated traffic, bot activity, paywall teaser views, manipulated engagement, or other ineligible activity may be excluded from advertising revenue calculations.",
          "Estimated advertising earnings may be adjusted before becoming Available Balance.",
          "See the [Advertising & Sponsored Content Policy](/policies/advertising) for advertising standards.",
        ],
      },
      {
        heading: "11. Refunds and Chargebacks",
        paragraphs: ["If a transaction is refunded, reversed, disputed, or charged back, the related publisher earnings may be:"],
        bullets: [
          "Removed while still pending",
          "Deducted from Available Balance",
          "Offset against future earnings",
          "Recovered from future payouts where permitted",
        ],
      },
      {
        heading: "Recovery of Invalid Earnings",
        paragraphs: ["Bookween may recover earnings related to fraudulent, reversed, or otherwise invalid transactions, including amounts that were previously paid out where legally and operationally appropriate."],
      },
      {
        heading: "12. Invalid or Manipulated Activity",
        paragraphs: ["Publishers must not attempt to artificially increase monetization activity.", "Prohibited conduct includes:"],
        bullets: [
          "Generating artificial views, clicks, reads, or engagement",
          "Using bots, scripts, automated systems, or traffic manipulation",
          "Coordinating fraudulent engagement",
          "Using multiple accounts to inflate earnings",
          "Creating fraudulent transactions",
          "Misleading users into purchasing memberships or paid access",
          "Manipulating advertising activity",
          "Attempting to bypass Bookween's monetization systems",
          "Encouraging others to perform artificial monetized activity",
        ],
      },
      {
        heading: "Enforcement",
        paragraphs: ["Bookween may invalidate earnings, hold payouts, suspend monetization, restrict accounts, or take other appropriate action where manipulation or abuse is detected. See the [Moderation Policy](/policies/moderation) and [Appeals & Enforcement Policy](/policies/appeals)."],
      },
      {
        heading: "13. Content Eligibility",
        paragraphs: ["Publishing content on Bookween does not automatically make that content eligible for monetization.", "Bookween may consider factors including:"],
        bullets: [
          "Content standards",
          "Originality",
          "Copyright compliance",
          "Safety requirements",
          "Advertising suitability",
          "Monetization policies",
          "Platform integrity",
          "Applicable laws and regulations",
        ],
      },
      {
        heading: "Published but Not Monetized",
        paragraphs: ["Content may remain published on Bookween while being restricted from one or more monetization programs. See [Content & Publishing Standards](/policies/publishing-standards)."],
      },
      {
        heading: "14. Taxes",
        paragraphs: [
          "Publishers are responsible for understanding and complying with tax obligations applicable to their earnings in their jurisdiction.",
          "Bookween may request tax information, apply withholding, issue tax-related documentation, or report payments where required by law, regulation, or payment providers.",
        ],
      },
      {
        heading: "15. Currency and Conversion",
        paragraphs: [
          "Bookween may display publisher earnings using a standard accounting currency such as United States dollars.",
          "If payouts are received in another currency, conversion rates and fees may be applied by Bookween's payment provider, banking partners, or the publisher's financial institution.",
          "The final amount received by the publisher may therefore differ from the displayed Bookween balance after applicable conversion or payout fees.",
        ],
      },
      {
        heading: "16. Holds and Reviews",
        paragraphs: ["Bookween may temporarily hold earnings or payouts when necessary. Reasons may include:"],
        bullets: [
          "Account security concerns",
          "Fraud investigations",
          "Chargeback activity",
          "Incomplete verification",
          "Invalid payout information",
          "Unusual revenue patterns",
          "Legal requirements",
          "Tax or compliance requirements",
          "Payment provider reviews",
          "Platform policy investigations",
        ],
      },
      {
        heading: "Legitimate Earnings",
        paragraphs: ["Bookween's intention is not to unreasonably withhold legitimate cleared publisher earnings."],
      },
      {
        heading: "17. Suspension or Loss of Monetization",
        paragraphs: [
          "Bookween may suspend, limit, or revoke monetization privileges for serious or repeated violations of Bookween policies.",
          "Where not restricted by law, fraud investigations, chargebacks, payment disputes, or other legitimate obligations, valid cleared earnings will be handled according to the applicable payout terms.",
          "Loss of monetization access does not necessarily require removal of the publisher's account or previously published content.",
        ],
      },
      {
        heading: "18. Changes to Monetization Terms",
        paragraphs: [
          "Bookween may introduce new monetization products, payout providers, revenue-sharing models, eligibility requirements, payout thresholds, fee structures, or payout procedures over time.",
          "Material changes affecting publisher earnings or payouts will be communicated with reasonable notice where appropriate.",
        ],
      },
      {
        heading: "19. Transparency",
        paragraphs: ["Bookween aims to provide publishers with clear information about their monetization activity. The publisher monetization dashboard may display information such as:"],
        bullets: [
          "Pending Earnings",
          "Available Balance",
          "Lifetime Earnings",
          "Paid Out",
          "Revenue Sources",
          "Membership Earnings",
          "Advertising Earnings",
          "Bonuses",
          "Adjustments",
          "Payout History",
          "Next Payout Window",
        ],
      },
      {
        heading: "The Principle",
        paragraphs: [
          "Bookween's monetization model is based on a simple principle: all revenue flows through Bookween. Publisher earnings are recorded transparently, cleared responsibly, and paid once the minimum payout threshold is reached.",
          "For eligible publishers, payouts are normally processed between the 14th and 21st of the following month, provided the publisher has reached the minimum US $100 Available Balance threshold.",
        ],
      },
    ],
    related: ["advertising", "verification", "terms", "publishingStandards"],
    closing: "All revenue flows through Bookween. Publisher earnings are recorded transparently, cleared responsibly, and paid once the minimum payout threshold is reached.",
  },
};

export function getPolicyBySlug(slug: string): PolicyKey | undefined {
  const entry = Object.entries(policyRoutes).find(([, route]) => route === `/policies/${slug}`);
  return entry?.[0] as PolicyKey | undefined;
}
