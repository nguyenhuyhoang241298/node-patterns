import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { NextResponse } from "next/server"

export async function GET() {
  const publicDir = join(process.cwd(), "public")
  const entries = await readdir(publicDir)
  const files = entries.filter((f) => f.toLowerCase().endsWith(".pdf"))
  return NextResponse.json({ files })
}
