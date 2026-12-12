import {
  HeadObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from "@aws-sdk/client-s3"

import { decodeTitle, PDF_PREFIX, titleFromFilename } from "@/lib/pdf-keys"
import type { PdfInfo } from "@/lib/pdf-types"

const REQUIRED_ENV = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
] as const

export const PRESIGN_EXPIRES_SECONDS = 3600

export function missingR2Env(
  env: Record<string, string | undefined>
): string[] {
  return REQUIRED_ENV.filter((name) => !env[name])
}

let cached: { client: S3Client; bucket: string } | null = null

export function getR2(): { client: S3Client; bucket: string } {
  if (cached) return cached
  const missing = missingR2Env(process.env)
  if (missing.length > 0) {
    throw new Error(`Thiếu cấu hình R2: ${missing.join(", ")}`)
  }
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
    // R2 rejects the default CRC32 checksums the SDK adds to presigned URLs
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  })
  cached = { client, bucket: process.env.R2_BUCKET! }
  return cached
}

export async function listPdfKeys(): Promise<
  { key: string; size: number; uploadedAt: string }[]
> {
  const { client, bucket } = getR2()
  const out: { key: string; size: number; uploadedAt: string }[] = []
  let token: string | undefined
  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: PDF_PREFIX,
        ContinuationToken: token,
      })
    )
    for (const obj of res.Contents ?? []) {
      if (!obj.Key?.toLowerCase().endsWith(".pdf")) continue
      out.push({
        key: obj.Key,
        size: obj.Size ?? 0,
        uploadedAt: (obj.LastModified ?? new Date(0)).toISOString(),
      })
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined
  } while (token)
  return out
}

export async function listPdfs(): Promise<PdfInfo[]> {
  const { client, bucket } = getR2()
  const objects = await listPdfKeys()
  const infos = await Promise.all(
    objects.map(async (obj) => {
      const fallback = titleFromFilename(obj.key.slice(PDF_PREFIX.length))
      try {
        const head = await client.send(
          new HeadObjectCommand({ Bucket: bucket, Key: obj.key })
        )
        const raw = head.Metadata?.title
        return { ...obj, title: raw ? decodeTitle(raw) : fallback }
      } catch {
        return { ...obj, title: fallback }
      }
    })
  )
  return infos.sort((a, b) => a.title.localeCompare(b.title))
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Lỗi không xác định"
}
