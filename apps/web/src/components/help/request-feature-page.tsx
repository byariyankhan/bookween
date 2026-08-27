import { FeedbackForm } from "@/components/help/feedback-form";
import { SupportPage } from "@/components/help/support-page";

export function RequestFeaturePage() {
  return (
    <SupportPage
      title="Request a Feature"
      description="Share an idea that could make Bookween better. Tell us what you'd like to see and how it would improve your experience."
    >
      <FeedbackForm kind="feature" />
    </SupportPage>
  );
}
