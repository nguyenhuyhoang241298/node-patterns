import { PutObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { NextResponse, type NextRequest } from "next/server"

import { encodeTitle, uniqueKey, validateUpload } from "@/lib/pdf-keys"
import {
  errorMessage,
  getR2,
  listPdfKeys,
  PRESIGN_EXPIRES_SECONDS,
} from "@/lib/r2"
import { checkUploadPassword } from "@/lib/upload-auth"

export const dynamic = "force-dynamic"

interface UploadRequest {
  filename?: unknown
  title?: unknown
  size?: unknown
}

export async function POST(request: NextRequest) {
  const password = request.headers.get("x-upload-password")
  if (!checkUploadPassword(password, process.env.UPLOAD_PASSWORD)) {
    return NextResponse.json({ error: "Sai mật khẩu tải lên" }, { status: 401 })
  }

  let body: UploadRequest
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 })
  }

  const filename = typeof body.filename === "string" ? body.filename : ""
  const size = typeof body.size === "number" ? body.size : 0
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 300)
      : filename

  const invalid = validateUpload({
    name: filename,
    size,
    // The browser's MIME type is not sent; "" makes validateUpload require a .pdf name
    type: "",
  })
  if (!filename || invalid) {
    return NextResponse.json(
      { error: invalid ?? "Thiếu tên file" },
      { status: 400 }
    )
  }

  try {
    const { client, bucket } = getR2()
    const existing = new Set((await listPdfKeys()).map((o) => o.key))
    const key = uniqueKey(filename, existing)
    const encodedTitle = encodeTitle(title)
    const url = await getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: "application/pdf",
        ContentLength: size,
        Metadata: { title: encodedTitle },
      }),
      {
        expiresIn: PRESIGN_EXPIRES_SECONDS,
        // Keep these as signed headers so the browser must send them as-is
        signableHeaders: new Set(["content-type"]),
        unhoistableHeaders: new Set(["x-amz-meta-title"]),
      }
    )
    return NextResponse.json({
      key,
      url,
      headers: {
        "Content-Type": "application/pdf",
        "x-amz-meta-title": encodedTitle,
      },
    })
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 })
  }
}
