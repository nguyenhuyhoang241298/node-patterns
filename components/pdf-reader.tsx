"use client"

import { useCallback, useRef, useState } from "react"
import { LeftToRightListBulletIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { PdfSidebar } from "@/components/pdf-sidebar"
import { PdfToc } from "@/components/pdf-toc"
import { PdfViewer, type PdfViewerHandle } from "@/components/pdf-viewer"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import type { OutlineItem } from "@/lib/pdf-types"
import type { pdfjs } from "@/lib/pdf-worker"

export function PdfReader() {
  const [currentFile, setCurrentFile] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [outline, setOutline] = useState<OutlineItem[]>([])
  const [tocOpen, setTocOpen] = useState(false)
  const pdfDocRef = useRef<pdfjs.PDFDocumentProxy | null>(null)
  const viewerRef = useRef<PdfViewerHandle>(null)

  const handleFileSelect = useCallback((key: string) => {
    pdfDocRef.current = null
    setCurrentFile(key)
    setCurrentPage(1)
    setTotalPages(0)
    setOutline([])
  }, [])

  const handleLoadSuccess = useCallback(
    (data: { numPages: number; outline: OutlineItem[] }) => {
      setTotalPages(data.numPages)
      setOutline(data.outline)
    },
    []
  )

  const handlePageChange = useCallback(
    (page: number) => {
      if (page >= 1 && page <= totalPages) {
        setCurrentPage(page)
      }
    },
    [totalPages]
  )

  const handleTocNavigate = useCallback(async (dest: OutlineItem["dest"]) => {
    const pdf = pdfDocRef.current
    if (!dest || !pdf) return

    try {
      const explicitDest =
        typeof dest === "string" ? await pdf.getDestination(dest) : dest
      if (!explicitDest || pdfDocRef.current !== pdf) return

      const ref = explicitDest[0] as { num: number; gen: number }
      const pageIndex = await pdf.getPageIndex(ref)
      if (pdfDocRef.current !== pdf) return
      setTocOpen(false)
      viewerRef.current?.scrollToPage(pageIndex + 1)
    } catch {
      // Destination could not be resolved; nothing to navigate to
    }
  }, [])

  const handleDocumentRef = useCallback(
    (pdf: pdfjs.PDFDocumentProxy | null) => {
      pdfDocRef.current = pdf
    },
    []
  )

  return (
    <SidebarProvider>
      <div className="flex h-svh w-full">
        <PdfSidebar currentFile={currentFile} onFileSelect={handleFileSelect} />

        <PdfViewer
          key={currentFile ?? "none"}
          ref={viewerRef}
          file={currentFile}
          onLoadSuccess={handleLoadSuccess}
          onDocumentRef={handleDocumentRef}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          toolbarStart={<SidebarTrigger aria-label="Danh sách tài liệu" />}
          toolbarEnd={
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Mục lục"
              onClick={() => setTocOpen(true)}
            >
              <HugeiconsIcon icon={LeftToRightListBulletIcon} />
            </Button>
          }
        />

        <aside className="hidden w-72 shrink-0 border-l lg:block">
          <PdfToc outline={outline} onNavigate={handleTocNavigate} />
        </aside>

        <Sheet open={tocOpen} onOpenChange={setTocOpen}>
          <SheetContent side="right" className="w-72 p-0 lg:hidden">
            <SheetHeader className="sr-only">
              <SheetTitle>Mục lục</SheetTitle>
              <SheetDescription>Chuyển nhanh tới một mục</SheetDescription>
            </SheetHeader>
            <PdfToc outline={outline} onNavigate={handleTocNavigate} />
          </SheetContent>
        </Sheet>
      </div>
    </SidebarProvider>
  )
}
