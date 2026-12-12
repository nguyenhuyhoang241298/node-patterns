import { GetObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { NextResponse, type NextRequest } from "next/server"

import { isValidPdfKey } from "@/lib/pdf-keys"
import { errorMessage, getR2, PRESIGN_EXPIRES_SECONDS } from "@/lib/r2"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key") ?? ""
  if (!isValidPdfKey(key)) {
    return NextResponse.json({ error: "Key không hợp lệ" }, { status: 400 })
  }
  try {
    const { client, bucket } = getR2()
    const url = await getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn: PRESIGN_EXPIRES_SECONDS }
    )
    return NextResponse.json({ url })
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 })
  }
}
