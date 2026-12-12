"use client"

import { useCallback, useEffect, useState } from "react"
import { useTheme } from "next-themes"
import {
  Book01Icon,
  Moon02Icon,
  Pdf01Icon,
  Sun01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { PdfUpload } from "@/components/pdf-upload"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  useSidebar,
} from "@/components/ui/sidebar"
import type { PdfInfo } from "@/lib/pdf-types"

interface PdfSidebarProps {
  currentFile: string | null
  onFileSelect: (key: string) => void
}

interface PdfListResponse {
  files: PdfInfo[]
  uploadRequiresPassword: boolean
  error?: string
}

async function fetchPdfList(): Promise<PdfListResponse> {
  try {
    const res = await fetch("/api/pdfs", { cache: "no-store" })
    const data: Partial<PdfListResponse> = await res.json()
    return {
      files: data.files ?? [],
      uploadRequiresPassword: Boolean(data.uploadRequiresPassword),
      error: data.error ?? (res.ok ? undefined : `Lỗi HTTP ${res.status}`),
    }
  } catch {
    return {
      files: [],
      uploadRequiresPassword: false,
      error: "Không tải được danh sách tài liệu",
    }
  }
}

export function PdfSidebar({ currentFile, onFileSelect }: PdfSidebarProps) {
  const [pdfs, setPdfs] = useState<PdfInfo[] | null>(null)
  const [requiresPassword, setRequiresPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { resolvedTheme, setTheme } = useTheme()
  const { isMobile, setOpenMobile } = useSidebar()

  const applyList = useCallback((data: PdfListResponse) => {
    setPdfs(data.files)
    setRequiresPassword(data.uploadRequiresPassword)
    setError(data.error ?? null)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchPdfList().then((data) => {
      if (cancelled) return
      applyList(data)
      if (data.files.length > 0 && !currentFile) {
        onFileSelect(data.files[0].key)
      }
    })
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const select = (key: string) => {
    onFileSelect(key)
    if (isMobile) setOpenMobile(false)
  }

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1">
          <HugeiconsIcon icon={Book01Icon} className="size-5" />
          <span className="font-medium">PDF Reader</span>
        </div>
        <PdfUpload
          requiresPassword={requiresPassword}
          onUploaded={async (key) => {
            applyList(await fetchPdfList())
            select(key)
          }}
        />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Tài liệu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {pdfs === null &&
                Array.from({ length: 3 }, (_, i) => (
                  <SidebarMenuItem key={i}>
                    <SidebarMenuSkeleton showIcon />
                  </SidebarMenuItem>
                ))}
              {error && (
                <div className="px-2 py-2 text-sm text-destructive">
                  {error}
                </div>
              )}
              {pdfs?.length === 0 && !error && (
                <div className="px-2 py-2 text-sm text-muted-foreground">
                  Không có file PDF
                </div>
              )}
              {pdfs?.map((pdf) => (
                <SidebarMenuItem key={pdf.key}>
                  <SidebarMenuButton
                    isActive={currentFile === pdf.key}
                    onClick={() => select(pdf.key)}
                    tooltip={pdf.title}
                  >
                    <HugeiconsIcon icon={Pdf01Icon} />
                    <span className="truncate">{pdf.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <HugeiconsIcon
            icon={resolvedTheme === "dark" ? Sun01Icon : Moon02Icon}
          />
          {resolvedTheme === "dark" ? "Chế độ sáng" : "Chế độ tối"}
        </Button>
      </SidebarFooter>
    </Sidebar>
  )
}
