"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { pdfjs } from "react-pdf"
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
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import {
  Moon02Icon,
  Sun01Icon,
  Book01Icon,
  Pdf01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

interface PdfInfo {
  filename: string
  title: string
}

interface PdfSidebarProps {
  currentFile: string | null
  onFileSelect: (filename: string) => void
}

function formatFilename(filename: string): string {
  return filename.replace(/\.pdf$/i, "").replace(/[-_]/g, " ")
}

export function PdfSidebar({ currentFile, onFileSelect }: PdfSidebarProps) {
  const [pdfs, setPdfs] = useState<PdfInfo[]>([])
  const { resolvedTheme, setTheme } = useTheme()

  useEffect(() => {
    async function loadPdfs() {
      const res = await fetch("/api/pdfs")
      const data: { files: string[] } = await res.json()

      const infos: PdfInfo[] = await Promise.all(
        data.files.map(async (filename) => {
          try {
            const pdf = await pdfjs.getDocument(`/${filename}`).promise
            const metadata = await pdf.getMetadata()
            const title =
              (metadata.info as Record<string, string>)?.Title ||
              formatFilename(filename)
            pdf.destroy()
            return { filename, title }
          } catch {
            return { filename, title: formatFilename(filename) }
          }
        })
      )

      setPdfs(infos)

      if (infos.length > 0 && !currentFile) {
        onFileSelect(infos[0].filename)
      }
    }

    loadPdfs()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1">
          <HugeiconsIcon icon={Book01Icon} className="size-5" />
          <span className="font-medium">PDF Reader</span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Tài liệu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {pdfs.length === 0 && (
                <div className="px-4 py-2 text-sm text-muted-foreground">
                  Không có file PDF
                </div>
              )}
              {pdfs.map((pdf) => (
                <SidebarMenuItem key={pdf.filename}>
                  <SidebarMenuButton
                    isActive={currentFile === pdf.filename}
                    onClick={() => onFileSelect(pdf.filename)}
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
          onClick={() =>
            setTheme(resolvedTheme === "dark" ? "light" : "dark")
          }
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
