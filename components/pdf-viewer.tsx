"use client"

import { useState, useCallback } from "react"
import { Document, Page, pdfjs } from "react-pdf"
import "react-pdf/dist/esm/Page/AnnotationLayer.css"
import "react-pdf/dist/esm/Page/TextLayer.css"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Loading03Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString()

interface OutlineItem {
  title: string
  dest: string | unknown[] | null
  items: OutlineItem[]
}

interface PdfViewerProps {
  file: string | null
  onLoadSuccess: (data: { numPages: number; outline: OutlineItem[] }) => void
  onDocumentRef?: (pdf: pdfjs.PDFDocumentProxy | null) => void
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export function PdfViewer({
  file,
  onLoadSuccess,
  onDocumentRef,
  currentPage,
  totalPages,
  onPageChange,
}: PdfViewerProps) {
  const [pageInputValue, setPageInputValue] = useState("")
  const [loading, setLoading] = useState(false)

  const handleDocumentLoadSuccess = useCallback(
    async (pdf: pdfjs.PDFDocumentProxy) => {
      const outline = (await pdf.getOutline()) ?? []
      onLoadSuccess({
        numPages: pdf.numPages,
        outline: outline as unknown as OutlineItem[],
      })
      onDocumentRef?.(pdf)
      setLoading(false)
    },
    [onLoadSuccess, onDocumentRef]
  )

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const page = parseInt(pageInputValue, 10)
      if (page >= 1 && page <= totalPages) {
        onPageChange(page)
      }
      setPageInputValue("")
    }
  }

  if (!file) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground">
        Chọn một file PDF để xem
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Navigation bar */}
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} />
        </Button>

        <span className="text-sm text-muted-foreground">
          Trang {currentPage} / {totalPages}
        </span>

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
        >
          <HugeiconsIcon icon={ArrowRight01Icon} />
        </Button>

        <Input
          className="w-20"
          placeholder="Đi đến..."
          value={pageInputValue}
          onChange={(e) => setPageInputValue(e.target.value)}
          onKeyDown={handlePageInputKeyDown}
          type="number"
          min={1}
          max={totalPages}
        />
      </div>

      {/* PDF content */}
      <ScrollArea className="flex-1">
        <div className="flex justify-center p-4">
          {loading && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
              Đang tải...
            </div>
          )}
          <Document
            file={`/${file}`}
            onLoadSuccess={handleDocumentLoadSuccess}
            onLoadStart={() => setLoading(true)}
            loading={null}
          >
            <Page
              pageNumber={currentPage}
              renderTextLayer={true}
              renderAnnotationLayer={true}
            />
          </Document>
        </div>
      </ScrollArea>
    </div>
  )
}
