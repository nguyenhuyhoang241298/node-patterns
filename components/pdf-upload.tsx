"use client"

import { useRef, useState } from "react"
import { Upload01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Button } from "@/components/ui/button"
import { titleFromFilename, validateUpload } from "@/lib/pdf-keys"
import { pdfjs } from "@/lib/pdf-worker"

const PASSWORD_STORAGE_KEY = "uploadPassword"

interface PdfUploadProps {
  requiresPassword: boolean
  onUploaded: (key: string) => void
}

interface UploadTarget {
  key: string
  url: string
  headers: Record<string, string>
}

async function readPdfTitle(file: File): Promise<string> {
  const fallback = titleFromFilename(file.name)
  try {
    const data = new Uint8Array(await file.arrayBuffer())
    const pdf = await pdfjs.getDocument({ data }).promise
    try {
      const { info } = await pdf.getMetadata()
      const title = (info as Record<string, unknown>)?.Title
      return typeof title === "string" && title.trim() ? title.trim() : fallback
    } finally {
      await pdf.destroy()
    }
  } catch {
    return fallback
  }
}

function putWithProgress(
  target: UploadTarget,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", target.url)
    for (const [name, value] of Object.entries(target.headers)) {
      xhr.setRequestHeader(name, value)
    }
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`R2 từ chối upload (HTTP ${xhr.status})`))
    xhr.onerror = () =>
      reject(new Error("Không kết nối được R2 (kiểm tra cấu hình CORS)"))
    xhr.send(file)
  })
}

export function PdfUpload({ requiresPassword, onUploaded }: PdfUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function upload(file: File) {
    setError(null)
    const invalid = validateUpload(file)
    if (invalid) {
      setError(invalid)
      return
    }

    let password = sessionStorage.getItem(PASSWORD_STORAGE_KEY)
    if (requiresPassword && !password) {
      password = window.prompt("Mật khẩu tải lên")
      if (!password) return
    }

    setProgress(0)
    try {
      const title = await readPdfTitle(file)
      const res = await fetch("/api/pdfs/upload-url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(password ? { "x-upload-password": password } : {}),
        },
        body: JSON.stringify({ filename: file.name, title, size: file.size }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) sessionStorage.removeItem(PASSWORD_STORAGE_KEY)
      if (!res.ok) throw new Error(data.error ?? `Lỗi HTTP ${res.status}`)
      if (password) sessionStorage.setItem(PASSWORD_STORAGE_KEY, password)

      await putWithProgress(data as UploadTarget, file, setProgress)
      onUploaded((data as UploadTarget).key)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload thất bại")
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="flex flex-col gap-1 px-2">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) upload(file)
        }}
      />
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        disabled={progress !== null}
        onClick={() => inputRef.current?.click()}
      >
        <HugeiconsIcon icon={Upload01Icon} />
        {progress === null ? "Tải lên PDF" : `Đang tải lên ${progress}%`}
      </Button>
      {progress !== null && (
        <div className="h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-primary transition-[width]"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
