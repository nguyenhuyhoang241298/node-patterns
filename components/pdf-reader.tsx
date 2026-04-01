"use client"

import { useState, useCallback, useRef } from "react"
import { pdfjs } from "react-pdf"
import { SidebarProvider } from "@/components/ui/sidebar"
import { PdfSidebar } from "@/components/pdf-sidebar"
import { PdfViewer, type PdfViewerHandle } from "@/components/pdf-viewer"
import { PdfToc } from "@/components/pdf-toc"

interface OutlineItem {
  title: string
  dest: string | unknown[] | null
  items: OutlineItem[]
}

export function PdfReader() {
  const [currentFile, setCurrentFile] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [outline, setOutline] = useState<OutlineItem[]>([])
  const pdfDocRef = useRef<pdfjs.PDFDocumentProxy | null>(null)
  const viewerRef = useRef<PdfViewerHandle>(null)

  const handleFileSelect = useCallback((filename: string) => {
    setCurrentFile(filename)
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
    if (!dest || !pdfDocRef.current) return

    try {
      let explicitDest: unknown[]
      if (typeof dest === "string") {
        explicitDest = (await pdfDocRef.current.getDestination(
          dest
        )) as unknown[]
      } else {
        explicitDest = dest
      }

      if (!explicitDest) return

      const ref = explicitDest[0] as { num: number; gen: number }
      const pageIndex = await pdfDocRef.current.getPageIndex(ref)
      const targetPage = pageIndex + 1
      viewerRef.current?.scrollToPage(targetPage)
    } catch {
      // If destination resolution fails, ignore silently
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
          ref={viewerRef}
          file={currentFile}
          onLoadSuccess={handleLoadSuccess}
          onDocumentRef={handleDocumentRef}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />

        <aside className="hidden w-72 shrink-0 border-l lg:block">
          <PdfToc outline={outline} onNavigate={handleTocNavigate} />
        </aside>
      </div>
    </SidebarProvider>
  )
}
