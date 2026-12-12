import { describe, expect, it } from "vitest"

import { checkUploadPassword } from "./upload-auth"

describe("checkUploadPassword", () => {
  it("allows anyone when no password is configured", () => {
    expect(checkUploadPassword(null, undefined)).toBe(true)
    expect(checkUploadPassword(null, "")).toBe(true)
  })
  it("rejects a wrong or missing password", () => {
    expect(checkUploadPassword("x", "secret")).toBe(false)
    expect(checkUploadPassword(null, "secret")).toBe(false)
  })
  it("accepts the right password", () => {
    expect(checkUploadPassword("secret", "secret")).toBe(true)
  })
})
