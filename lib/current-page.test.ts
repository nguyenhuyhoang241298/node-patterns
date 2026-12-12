import { describe, expect, it } from "vitest"

import { findPageAtOffset } from "./current-page"

describe("findPageAtOffset", () => {
  const tops = [0, 100, 200]
  it("returns the first page at the very top", () => {
    expect(findPageAtOffset(tops, 0)).toBe(1)
  })
  it("returns the page whose top is at or above the offset", () => {
    expect(findPageAtOffset(tops, 150)).toBe(2)
    expect(findPageAtOffset(tops, 200)).toBe(3)
  })
  it("returns the last page when scrolled past the end", () => {
    expect(findPageAtOffset(tops, 99999)).toBe(3)
  })
  it("returns page 1 above the first page or with no pages", () => {
    expect(findPageAtOffset(tops, -5)).toBe(1)
    expect(findPageAtOffset([], 0)).toBe(1)
  })
  it("handles a long document", () => {
    const many = Array.from({ length: 1000 }, (_, i) => i * 50)
    expect(findPageAtOffset(many, 50 * 742 + 10)).toBe(743)
  })
})
