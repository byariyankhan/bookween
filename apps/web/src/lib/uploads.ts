// Single source of truth for the image-upload size cap — both the server
// routes (api/upload/image, api/user/avatar) and every client-side upload
// handler check against this, so the limit can't drift between "what the
// server actually rejects" and "what the client tells someone before even
// trying."
export const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGE_UPLOAD_LABEL = "4MB";

// Verification-document upload limits — shared by the client form and
// POST /api/verification/documents / POST /api/verification/applications.
export const MAX_VERIFICATION_DOCUMENT_BYTES = 4 * 1024 * 1024;
export const MAX_VERIFICATION_DOCUMENT_LABEL = "4MB";
// Caps how many documents one application can reference, and doubles as a
// cheap per-hour upload rate limit (see the upload route) — this app has no
// general rate-limiting infrastructure (a known, explicitly-deferred,
// project-wide gap — see AI_HANDOFF.md), so this is a narrow, local guard
// against someone scripting a flood of uploads, not a general solution.
export const MAX_VERIFICATION_DOCUMENTS_PER_APPLICATION = 5;
export const MAX_VERIFICATION_UPLOADS_PER_HOUR = 10;
