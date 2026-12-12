// The backend's reason rule for admin-decrypt and certificate-file; shared by the server and the reason boxes.
export const UNLOCK_REASON_MIN = 10;
export const UNLOCK_REASON_MAX = 500;

export function isValidUnlockReason(reason: unknown): reason is string {
  if (typeof reason !== "string") return false;
  const length = reason.trim().length;
  return length >= UNLOCK_REASON_MIN && length <= UNLOCK_REASON_MAX;
}
