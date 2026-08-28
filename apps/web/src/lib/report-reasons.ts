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

// What a reader can file a report against. "conversation" was here for
// 07.04's Report conversation row and was removed with it (founder's call,
// 2026-08-28) — blocking already ends a thread and deleting already removes
// it. Reports already stored against a conversation keep their own type in
// the database and stay readable and resolvable in the admin queue; this
// list is what NEW reports are validated against.
export const REPORT_TARGET_TYPES = ["article", "comment"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export function isReportTargetType(value: string): value is ReportTargetType {
  return (REPORT_TARGET_TYPES as readonly string[]).includes(value);
}

export const MAX_REPORT_DETAILS_LENGTH = 1000;
// Narrow, endpoint-local abuse guard (this app still has no general
// rate-limiting infrastructure — the same known, deliberate gap as the
// verification-document upload cap).
export const MAX_REPORTS_PER_HOUR = 10;
