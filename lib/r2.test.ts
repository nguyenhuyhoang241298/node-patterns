import { describe, expect, it } from "vitest"

import { missingR2Env } from "./r2"

describe("missingR2Env", () => {
  it("lists every missing variable", () => {
    expect(missingR2Env({ R2_BUCKET: "b" })).toEqual([
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
    ])
  })
  it("returns nothing when all are set", () => {
    expect(
      missingR2Env({
        R2_ACCOUNT_ID: "a",
        R2_ACCESS_KEY_ID: "k",
        R2_SECRET_ACCESS_KEY: "s",
        R2_BUCKET: "b",
      })
    ).toEqual([])
  })
})
