// Single source of truth for the report-reason options — matches the
// existing report sheet's list exactly. Same shape as
// verification-categories.ts / reading-interests.ts.
export const REPORT_REASONS = [
  "Spam or misleading",
  "Harassment or hate speech",
  "Inappropriate content",
  "Copyright violation",
  "False information",
  "Other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export function isReportReason(value: string): value is ReportReason {
  return (REPORT_REASONS as readonly string[]).includes(value);
}

// "conversation" is 07.04's Report conversation. The reported thing is the
// thread, not one message: a report about a person harassing you is about
// the exchange, and picking one line out of it loses the pattern that
// makes it reportable.
export const REPORT_TARGET_TYPES = ["article", "comment", "conversation"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export function isReportTargetType(value: string): value is ReportTargetType {
  return (REPORT_TARGET_TYPES as readonly string[]).includes(value);
}

export const MAX_REPORT_DETAILS_LENGTH = 1000;
// Narrow, endpoint-local abuse guard (this app still has no general
// rate-limiting infrastructure — the same known, deliberate gap as the
// verification-document upload cap).
export const MAX_REPORTS_PER_HOUR = 10;
