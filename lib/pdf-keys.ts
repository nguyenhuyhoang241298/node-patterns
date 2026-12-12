export const PDF_PREFIX = "pdfs/"
export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024

export function sanitizeFilename(name: string): string {
  const base = name
    .replace(/\.pdf$/i, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
  return `${base || "document"}.pdf`
}

export function uniqueKey(filename: string, existingKeys: Set<string>): string {
  const base = sanitizeFilename(filename).replace(/\.pdf$/, "")
  let key = `${PDF_PREFIX}${base}.pdf`
  for (let n = 1; existingKeys.has(key); n++) {
    key = `${PDF_PREFIX}${base}-${n}.pdf`
  }
  return key
}

export function isValidPdfKey(key: string): boolean {
  if (!key.startsWith(PDF_PREFIX) || !key.endsWith(".pdf")) return false
  const rest = key.slice(PDF_PREFIX.length)
  return rest.length > 4 && !rest.includes("/") && !rest.includes("..")
}

export function encodeTitle(title: string): string {
  return encodeURIComponent(title)
}

export function decodeTitle(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function titleFromFilename(name: string): string {
  return name
    .replace(/\.pdf$/i, "")
    .replace(/[-_]+/g, " ")
    .trim()
}

export function validateUpload(file: {
  name: string
  size: number
  type: string
}): string | null {
  const isPdf =
    file.type === "application/pdf" ||
    (file.type === "" && /\.pdf$/i.test(file.name))
  if (!isPdf) return "Chỉ hỗ trợ file PDF"
  if (file.size <= 0) return "File rỗng"
  if (file.size > MAX_UPLOAD_BYTES) return "File vượt quá giới hạn 200 MB"
  return null
}
