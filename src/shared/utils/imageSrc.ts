/*
 * Pasted pictures come from FileReader.readAsDataURL(), so an image the app
 * itself made is always a base64 png, jpeg, gif or webp data URL.
 */
const PASTED_IMAGE_SRC = /^data:image\/(?:png|jpeg|gif|webp);base64,/i

/**
 * Whether a value is an image the app produced. An imported investigation has
 * no reason to point the canvas at a remote host: rendering such a URL would
 * make the analyst's browser request it and reveal their IP and that the file
 * was opened (docs/security-audit SEC-PRIV-001).
 */
export function isSafeImageSrc(value: string | undefined): value is string {
  return value !== undefined && PASTED_IMAGE_SRC.test(value)
}
