import { createHash, timingSafeEqual } from "node:crypto"

function digest(value: string) {
  return createHash("sha256").update(value).digest()
}

export function checkUploadPassword(
  provided: string | null,
  expected: string | undefined
): boolean {
  if (!expected) return true
  if (provided === null) return false
  return timingSafeEqual(digest(provided), digest(expected))
}
