"use client"

import {
  useState,
  useCallback,
  useRef,
  useEffect,
  useImperativeHandle,
  forwardRef,
  memo,
} from "react"
import { Document, Page, pdfjs } from "react-pdf"
import "react-pdf/dist/Page/AnnotationLayer.css"
import "react-pdf/dist/Page/TextLayer.css"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Loading03Icon,
  Add01Icon,
  Remove01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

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

const ZOOM_STEP = 0.25
const ZOOM_MIN = 0.5
const ZOOM_MAX = 3
const OVERSCAN = 3 // render pages within ±3 of visible range

export interface PdfViewerHandle {
  scrollToPage: (page: number) => void
}

const LazyPage = memo(function LazyPage({
  pageNumber,
  scale,
  isNearViewport,
  estimatedHeight,
}: {
  pageNumber: number
  scale: number
  isNearViewport: boolean
  estimatedHeight: number
}) {
  if (!isNearViewport) {
    return (
      <div
        style={{
          height: estimatedHeight,
          contentVisibility: "auto",
          containIntrinsicHeight: `${estimatedHeight}px`,
        }}
      />
    )
  }

  return (
    <Page
      pageNumber={pageNumber}
      scale={scale}
      renderTextLayer={true}
      renderAnnotationLayer={true}
    />
  )
})

export const PdfViewer = forwardRef<PdfViewerHandle, PdfViewerProps>(
  function PdfViewer(
    { file, onLoadSuccess, onDocumentRef, currentPage, totalPages, onPageChange },
    ref
  ) {
  const [pageInputValue, setPageInputValue] = useState("")
  const [loading, setLoading] = useState(false)
  const [scale, setScale] = useState(1)
  const [visiblePages, setVisiblePages] = useState<Set<number>>(new Set([1]))
  const [pageHeight, setPageHeight] = useState(1056) // A4 default at scale=1
  const containerRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map())
  const isScrollingToPage = useRef(false)

  const handleDocumentLoadSuccess = useCallback(
    async (pdf: pdfjs.PDFDocumentProxy) => {
      const outline = (await pdf.getOutline()) ?? []
      onLoadSuccess({
        numPages: pdf.numPages,
        outline: outline as unknown as OutlineItem[],
      })
      onDocumentRef?.(pdf)
      setLoading(false)

      // Get actual first page height for accurate placeholders
      const page = await pdf.getPage(1)
      const viewport = page.getViewport({ scale: 1 })
      setPageHeight(viewport.height)
    },
    [onLoadSuccess, onDocumentRef]
  )

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const page = parseInt(pageInputValue, 10)
      if (page >= 1 && page <= totalPages) {
        scrollToPage(page)
      }
      setPageInputValue("")
    }
  }

  const scrollToPage = useCallback(
    (page: number) => {
      const el = pageRefs.current.get(page)
      if (el && containerRef.current) {
        isScrollingToPage.current = true
        // Pre-expand visible range so the target page renders before scroll
        setVisiblePages((prev) => {
          const next = new Set(prev)
          for (
            let i = Math.max(1, page - OVERSCAN);
            i <= Math.min(totalPages, page + OVERSCAN);
            i++
          ) {
            next.add(i)
          }
          return next
        })
        // Use requestAnimationFrame to ensure render before scroll
        requestAnimationFrame(() => {
          el.scrollIntoView({ behavior: "smooth", block: "start" })
        })
        onPageChange(page)
        setTimeout(() => {
          isScrollingToPage.current = false
        }, 600)
      }
    },
    [onPageChange, totalPages]
  )

  useImperativeHandle(ref, () => ({ scrollToPage }), [scrollToPage])

  // Pinch-to-zoom on trackpad (Ctrl+wheel)
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const delta = -e.deltaY * 0.01
      setScale((s) =>
        Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((s + delta) * 100) / 100))
      )
    }

    container.addEventListener("wheel", handleWheel, { passive: false })
    return () => container.removeEventListener("wheel", handleWheel)
  }, [])

  // Track visible pages via IntersectionObserver
  useEffect(() => {
    if (!containerRef.current || totalPages === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const newVisible = new Set<number>()
        let topVisiblePage: number | null = null

        for (const entry of entries) {
          const pageNum = Number(entry.target.getAttribute("data-page"))
          if (entry.isIntersecting && pageNum) {
            newVisible.add(pageNum)
            if (topVisiblePage === null || pageNum < topVisiblePage) {
              topVisiblePage = pageNum
            }
          }
        }

        if (newVisible.size > 0) {
          setVisiblePages(newVisible)
          if (!isScrollingToPage.current && topVisiblePage !== null) {
            onPageChange(topVisiblePage)
          }
        }
      },
      {
        root: containerRef.current,
        // Start observing when page enters a larger area (1 viewport above/below)
        rootMargin: "100% 0px",
        threshold: 0,
      }
    )

    for (const [, el] of pageRefs.current) {
      observer.observe(el)
    }

    return () => observer.disconnect()
  }, [totalPages, onPageChange])

  const setPageRef = useCallback(
    (page: number) => (el: HTMLDivElement | null) => {
      if (el) {
        pageRefs.current.set(page, el)
      } else {
        pageRefs.current.delete(page)
      }
    },
    []
  )

  const isNearViewport = useCallback(
    (page: number) => {
      for (const v of visiblePages) {
        if (Math.abs(page - v) <= OVERSCAN) return true
      }
      return false
    },
    [visiblePages]
  )

  const zoomIn = () => setScale((s) => Math.min(s + ZOOM_STEP, ZOOM_MAX))
  const zoomOut = () => setScale((s) => Math.max(s - ZOOM_STEP, ZOOM_MIN))

  const estimatedHeight = pageHeight * scale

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
          onClick={() => scrollToPage(currentPage - 1)}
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
          onClick={() => scrollToPage(currentPage + 1)}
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

        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={zoomOut}
            disabled={scale <= ZOOM_MIN}
          >
            <HugeiconsIcon icon={Remove01Icon} />
          </Button>

          <span className="w-12 text-center text-sm text-muted-foreground">
            {Math.round(scale * 100)}%
          </span>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={zoomIn}
            disabled={scale >= ZOOM_MAX}
          >
            <HugeiconsIcon icon={Add01Icon} />
          </Button>
        </div>
      </div>

      {/* PDF content — continuous scroll with lazy rendering */}
      <div ref={containerRef} className="flex-1 overflow-auto">
        {loading && (
          <div className="flex items-center justify-center gap-2 p-8 text-muted-foreground">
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
          {totalPages > 0 &&
            Array.from({ length: totalPages }, (_, i) => (
              <div
                key={i + 1}
                ref={setPageRef(i + 1)}
                data-page={i + 1}
                className="flex justify-center border-b border-muted py-4"
                style={{
                  contentVisibility: "auto",
                  containIntrinsicHeight: `${estimatedHeight + 32}px`,
                }}
              >
                <LazyPage
                  pageNumber={i + 1}
                  scale={scale}
                  isNearViewport={isNearViewport(i + 1)}
                  estimatedHeight={estimatedHeight}
                />
              </div>
            ))}
        </Document>
      </div>
    </div>
  )
})
