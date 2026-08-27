import { FeedbackForm } from "@/components/help/feedback-form";
import { SupportPage } from "@/components/help/support-page";

export function ReportProblemPage() {
  return (
    <SupportPage
      title="Report a Problem"
      description="Tell us what happened and where you noticed it. Clear details help us investigate and fix issues faster."
    >
      <FeedbackForm kind="problem" />
    </SupportPage>
  );
}
