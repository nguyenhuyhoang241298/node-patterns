import { NextResponse } from "next/server"

import { errorMessage, listPdfs } from "@/lib/r2"

export const dynamic = "force-dynamic"

export async function GET() {
  const uploadRequiresPassword = Boolean(process.env.UPLOAD_PASSWORD)
  try {
    const files = await listPdfs()
    return NextResponse.json({ files, uploadRequiresPassword })
  } catch (error) {
    return NextResponse.json(
      { files: [], uploadRequiresPassword, error: errorMessage(error) },
      { status: 500 }
    )
  }
}
