import Link from "next/link";

const verificationCategories = ["Author", "Journalist", "Researcher or Academic", "Educator", "Physician or Medical Professional", "Lawyer", "Business Leader or Entrepreneur", "Engineer", "Software Developer", "Video Editor", "Designer", "Photographer", "Filmmaker", "Marketing or Media Professional"];
const discoveryValues = ["Thoughtful writing", "Knowledgeable perspectives", "Credible professionals", "Original ideas", "Literature and storytelling", "Research and analysis", "Subjects worth exploring deeply"];
const principles = ["Depth over noise.", "Credibility over popularity.", "Thought over reaction.", "Reading over scrolling.", "Trust over vanity badges."];

export function AboutBookweenContent() {
  return (
    <div className="space-y-9 text-sm leading-6 text-text-muted sm:text-base sm:leading-7">
      <section className="space-y-4">
        <p>Bookween is a social publishing platform designed for people who believe ideas deserve more than a few seconds of attention.</p>
        <p>We are building a space for long-form writing, thoughtful discussion, professional insight, literature, research, analysis, storytelling, and ideas worth spending time with.</p>
        <p>Our goal is simple: respect the reader&apos;s time and give credible voices a place to be heard.</p>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-text">A different pace</h2>
        <p>Most social platforms are designed around speed. Short posts, endless scrolling, constant notifications, and rapid engagement make it easy to consume more while remembering less.</p>
        <p>Bookween takes a different approach. We believe meaningful ideas need space to develop, readers deserve substance, and publishing should carry responsibility.</p>
        <p>That is why Bookween is built around deeper reading rather than endless short-form consumption.</p>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-text">Joining is open. Publishing is earned.</h2>
        <p>Anyone can create a Bookween account. Readers can discover articles, follow people, save writing, participate in discussions, and build a personalized reading experience.</p>
        <p>Publishing works differently. To publish on Bookween, a member must first be approved in at least one recognized Bookween verification category.</p>
        <p>This creates an important distinction: joining Bookween is open. Publishing on Bookween is earned.</p>
        <PolicyLink href="/policies/verification">Learn more about our Verification Policy.</PolicyLink>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-text">Verification gives context</h2>
        <p>Bookween does not rely on one generic verification checkmark. Verification tells readers why a person has been verified.</p>
        <p>A member may be verified as an:</p>
        <List items={verificationCategories} />
        <p>Additional categories may be introduced as Bookween grows.</p>
        <p>Each category has its own verification standards based on relevant work, professional background, credentials, portfolio, publications, established standing, or other appropriate evidence.</p>
        <p>Verification cannot simply be purchased. A verification badge also does not mean Bookween endorses every statement or opinion made by that member. It means the member has been reviewed for the category represented by the badge.</p>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-text">Long-form by design</h2>
        <p>Bookween is intentionally a long-form platform. We want writers to develop ideas rather than compress everything into a few sentences designed to win a moment of attention.</p>
        <p>Current publishing standards require substantial written content, alongside quality, originality, and platform standards.</p>
        <p>The purpose is not to make writing unnecessarily long. The purpose is to create an environment where publishing requires thought, effort, and substance.</p>
        <PolicyLink href="/policies/publishing-standards">Read our Content &amp; Publishing Standards.</PolicyLink>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-text">Attention has value</h2>
        <p>Bookween is designed around the value of attention. We want readers to discover:</p>
        <List items={discoveryValues} />
        <p>Our recommendation systems are intended to help people discover relevant writing and voices rather than simply maximize compulsive scrolling.</p>
        <p>Your attention should be respected, not exploited.</p>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-text">A body of thought</h2>
        <p>Bookween can also become a place where professionals demonstrate not only what they do, but how they think.</p>
        <p>A verified video editor may write about storytelling and pacing. A physician may explain developments in medicine. An entrepreneur may share lessons from building a company. A researcher may make complex ideas accessible. A photographer may discuss visual storytelling.</p>
        <p>Over time, a Bookween profile can become a body of thought, professional credibility, and published work that exists alongside a traditional portfolio or professional profile.</p>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-text">Standards apply to everyone</h2>
        <p>Verification alone does not exempt anyone from Bookween&apos;s standards. Published content remains subject to our safety, publishing, copyright, and community policies.</p>
        <p>Bookween may use automated systems and human review to help identify content that violates platform rules. Where pre-publication moderation applies, content can remain private while required checks are completed.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-2"><PolicyLink href="/policies/community-guidelines">Community Guidelines</PolicyLink><PolicyLink href="/policies/moderation">Moderation Policy</PolicyLink><PolicyLink href="/policies/copyright">Copyright &amp; Intellectual Property Policy</PolicyLink><PolicyLink href="/policies/monetization">Monetization Policy</PolicyLink></div>
      </section>
      <section className="space-y-2 border-y border-border py-6 text-base font-semibold text-text">{principles.map((principle) => <p key={principle}>{principle}</p>)}</section>
      <section className="space-y-4">
        <p>Bookween is being built around these principles.</p>
        <p>Bookween is still evolving. As the platform grows, we plan to continue improving publishing, verification, discovery, moderation, professional identity, and the overall reading experience while preserving the principle at the center of the product: people&apos;s time and attention have value.</p>
      </section>
    </div>
  );
}

function List({ items }: { items: string[] }) {
  return <ul className="space-y-1.5 pl-5 marker:text-accent">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

function PolicyLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="font-semibold text-accent hover:underline">{children}</Link>;
}
