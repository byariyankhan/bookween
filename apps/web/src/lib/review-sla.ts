// How long the Bookween team takes to answer — stated once, for every
// screen that has to say it.
//
// The founder confirmed this directly (2026-08-27): *"আমরা মানে আমাদের টিম
// ৩/৫ দিনের মধ্যে ই রিপ্লাই দেই"* — the team replies to verification
// applications, reports and support messages inside this window.
//
// It had been removed twice before, on the reasoning that nothing in the
// code could honour it. That reasoning was wrong about the KIND of fact it
// is: this is a commitment people keep, not a number the backend measures,
// and the founder is its only real source. He has now given it.
//
// The rule it does not overturn: never restore an SLA, a rate or a count
// this file does not carry unless he states it too. The report sheet's own
// frame promises "within 24 hours" — a different, stronger promise nobody
// has confirmed — so that screen says this instead.
//
// One string, not five: if the team's turnaround changes it changes here,
// rather than in five screens that would then disagree with each other.
export const REVIEW_TURNAROUND = "3-5 business days";

/** The line the verification frames draw, verbatim. */
export const REVIEW_TIME_LINE = `Estimated review time: ${REVIEW_TURNAROUND}`;
