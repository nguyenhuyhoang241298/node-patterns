import { describe, expect, it } from "vitest"

import { clampScale, fitWidthScale } from "./zoom"

describe("clampScale", () => {
  it("keeps values in range and rounds to 2 decimals", () => {
    expect(clampScale(0.1)).toBe(0.5)
    expect(clampScale(9)).toBe(3)
    expect(clampScale(1.23456)).toBe(1.23)
  })
})

describe("fitWidthScale", () => {
  it("uses the default scale when the page fits", () => {
    expect(fitWidthScale(2000, 612)).toBe(1.75)
  })
  it("shrinks to the container width minus padding on small screens", () => {
    // 390px phone, 612pt page, 16px padding each side → (390-32)/612
    expect(fitWidthScale(390, 612)).toBe(0.58)
  })
  it("never goes below the minimum zoom", () => {
    expect(fitWidthScale(100, 612)).toBe(0.5)
  })
  it("falls back to the default when sizes are unknown", () => {
    expect(fitWidthScale(0, 612)).toBe(1.75)
    expect(fitWidthScale(800, 0)).toBe(1.75)
  })
})
