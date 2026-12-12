import { describe, expect, it } from "vitest"

import {
  decodeTitle,
  encodeTitle,
  isValidPdfKey,
  MAX_UPLOAD_BYTES,
  sanitizeFilename,
  titleFromFilename,
  uniqueKey,
  validateUpload,
} from "./pdf-keys"

describe("sanitizeFilename", () => {
  it("strips diacritics and unsafe characters", () => {
    expect(sanitizeFilename("Sách Node #1?.PDF")).toBe("Sach-Node-1.pdf")
  })
  it("falls back to document.pdf when nothing is left", () => {
    expect(sanitizeFilename("???.pdf")).toBe("document.pdf")
  })
  it("adds .pdf when missing", () => {
    expect(sanitizeFilename("book")).toBe("book.pdf")
  })
  it("turns đ into d", () => {
    expect(sanitizeFilename("Đọc.pdf")).toBe("Doc.pdf")
  })
})

describe("uniqueKey", () => {
  it("uses the plain key when free", () => {
    expect(uniqueKey("a.pdf", new Set())).toBe("pdfs/a.pdf")
  })
  it("adds the first free numeric suffix", () => {
    expect(uniqueKey("a.pdf", new Set(["pdfs/a.pdf", "pdfs/a-1.pdf"]))).toBe(
      "pdfs/a-2.pdf"
    )
  })
})

describe("isValidPdfKey", () => {
  it("accepts keys directly under pdfs/", () => {
    expect(isValidPdfKey("pdfs/a.pdf")).toBe(true)
  })
  it("rejects traversal, other prefixes and nested keys", () => {
    expect(isValidPdfKey("pdfs/../x.pdf")).toBe(false)
    expect(isValidPdfKey("other/a.pdf")).toBe(false)
    expect(isValidPdfKey("pdfs/sub/a.pdf")).toBe(false)
    expect(isValidPdfKey("pdfs/a.txt")).toBe(false)
  })
})

describe("title encoding", () => {
  it("round-trips Vietnamese text", () => {
    expect(decodeTitle(encodeTitle("Mẫu thiết kế"))).toBe("Mẫu thiết kế")
  })
  it("encodes to ASCII only", () => {
    expect(encodeTitle("Mẫu")).toMatch(/^[\x20-\x7e]*$/)
  })
  it("returns raw value when it cannot be decoded", () => {
    expect(decodeTitle("%E0%A4%A")).toBe("%E0%A4%A")
  })
  it("derives a title from a filename", () => {
    expect(titleFromFilename("node_design-patterns.pdf")).toBe(
      "node design patterns"
    )
  })
})

describe("validateUpload", () => {
  it("rejects non-PDF files", () => {
    expect(
      validateUpload({ name: "a.txt", size: 1, type: "text/plain" })
    ).not.toBeNull()
  })
  it("rejects files over the size limit", () => {
    expect(
      validateUpload({
        name: "a.pdf",
        size: MAX_UPLOAD_BYTES + 1,
        type: "application/pdf",
      })
    ).not.toBeNull()
  })
  it("rejects empty files", () => {
    expect(
      validateUpload({ name: "a.pdf", size: 0, type: "application/pdf" })
    ).not.toBeNull()
  })
  it("accepts a normal PDF", () => {
    expect(
      validateUpload({ name: "a.pdf", size: 10, type: "application/pdf" })
    ).toBeNull()
  })
  it("accepts a .pdf with an empty browser type", () => {
    expect(validateUpload({ name: "a.pdf", size: 10, type: "" })).toBeNull()
  })
})

describe("validateUpload with unknown type", () => {
  it("rejects a non-.pdf name", () => {
    expect(validateUpload({ name: "a.txt", size: 10, type: "" })).not.toBeNull()
  })
})
