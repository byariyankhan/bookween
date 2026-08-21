// Single source of truth for the image-upload size cap — both the server
// routes (api/upload/image, api/user/avatar) and every client-side upload
// handler check against this, so the limit can't drift between "what the
// server actually rejects" and "what the client tells someone before even
// trying."
export const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGE_UPLOAD_LABEL = "4MB";
