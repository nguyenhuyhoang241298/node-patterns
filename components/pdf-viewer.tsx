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
const OVERSCAN = 5
const ZOOM_DEBOUNCE_MS = 200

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
    return <div style={{ height: estimatedHeight }} />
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

function clampScale(s: number) {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(s * 100) / 100))
}

export const PdfViewer = forwardRef<PdfViewerHandle, PdfViewerProps>(
  function PdfViewer(
    {
      file,
      onLoadSuccess,
      onDocumentRef,
      currentPage,
      totalPages,
      onPageChange,
    },
    ref
  ) {
    const [pageInputValue, setPageInputValue] = useState("")
    const [loading, setLoading] = useState(false)
    // renderScale = actual react-pdf scale (crisp render)
    // visualScale = CSS transform scale (smooth animation during pinch)
    const [renderScale, setRenderScale] = useState(1.75)
    const [visualScale, setVisualScale] = useState(1.75)
    const [visiblePages, setVisiblePages] = useState<Set<number>>(new Set([1]))
    const [pageHeight, setPageHeight] = useState(1056)
    const containerRef = useRef<HTMLDivElement>(null)
    const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map())
    const isScrollingToPage = useRef(false)
    const zoomDebounceRef = useRef<ReturnType<typeof setTimeout>>(null)

    const handleDocumentLoadSuccess = useCallback(
      async (pdf: pdfjs.PDFDocumentProxy) => {
        const outline = (await pdf.getOutline()) ?? []
        onLoadSuccess({
          numPages: pdf.numPages,
          outline: outline as unknown as OutlineItem[],
        })
        onDocumentRef?.(pdf)
        setLoading(false)

        const page = await pdf.getPage(1)
        const viewport = page.getViewport({ scale: 1 })
        setPageHeight(viewport.height)
      },
      [onLoadSuccess, onDocumentRef]
    )

    const handlePageInputKeyDown = (
      e: React.KeyboardEvent<HTMLInputElement>
    ) => {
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

    // Commit zoom: apply visualScale as renderScale, preserve current page position
    const commitZoom = useCallback(
      (newScale: number) => {
        const container = containerRef.current
        if (!container) {
          setRenderScale(newScale)
          setVisualScale(newScale)
          return
        }

        // Find the current page element and its offset relative to the container
        const pageEl = pageRefs.current.get(currentPage)
        const oldScale = renderScale
        const pageOffsetFromTop = pageEl
          ? pageEl.offsetTop - container.scrollTop
          : 0

        // Expand visible range around current page before scale change
        setVisiblePages((prev) => {
          const next = new Set(prev)
          for (
            let i = Math.max(1, currentPage - OVERSCAN);
            i <= Math.min(totalPages, currentPage + OVERSCAN);
            i++
          ) {
            next.add(i)
          }
          return next
        })

        setRenderScale(newScale)
        setVisualScale(newScale)

        // Restore scroll so the current page stays at the same visual position
        requestAnimationFrame(() => {
          const pageElAfter = pageRefs.current.get(currentPage)
          if (pageElAfter) {
            container.scrollTop = pageElAfter.offsetTop - pageOffsetFromTop
          }
        })
      },
      [currentPage, totalPages, renderScale]
    )

    // Pinch-to-zoom on trackpad (Ctrl+wheel)
    useEffect(() => {
      const container = containerRef.current
      if (!container) return

      const handleWheel = (e: WheelEvent) => {
        if (!e.ctrlKey) return
        e.preventDefault()

        const delta = -e.deltaY * 0.01
        setVisualScale((s) => clampScale(s + delta))

        // Debounce the actual re-render
        if (zoomDebounceRef.current) clearTimeout(zoomDebounceRef.current)
        zoomDebounceRef.current = setTimeout(() => {
          setVisualScale((current) => {
            commitZoom(current)
            return current
          })
        }, ZOOM_DEBOUNCE_MS)
      }

      container.addEventListener("wheel", handleWheel, { passive: false })
      return () => container.removeEventListener("wheel", handleWheel)
    }, [commitZoom])

    // Button zoom — apply immediately
    const zoomIn = () => {
      const newScale = clampScale(renderScale + ZOOM_STEP)
      commitZoom(newScale)
    }
    const zoomOut = () => {
      const newScale = clampScale(renderScale - ZOOM_STEP)
      commitZoom(newScale)
    }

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
          rootMargin: "100% 0px",
          threshold: 0,
        }
      )

      for (const [, el] of pageRefs.current) {
        observer.observe(el)
      }

      return () => observer.disconnect()
    }, [totalPages, onPageChange, renderScale])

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

    const estimatedHeight = pageHeight * renderScale
    // CSS transform ratio for smooth visual zoom during pinch
    const cssZoomRatio = visualScale / renderScale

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
              disabled={renderScale <= ZOOM_MIN}
            >
              <HugeiconsIcon icon={Remove01Icon} />
            </Button>

            <span className="w-12 text-center text-sm text-muted-foreground">
              {Math.round(visualScale * 100)}%
            </span>

            <Button
              variant="ghost"
              size="icon-sm"
              onClick={zoomIn}
              disabled={renderScale >= ZOOM_MAX}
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
            <div
              style={{
                transform:
                  cssZoomRatio !== 1 ? `scale(${cssZoomRatio})` : undefined,
                transformOrigin: "top center",
                transition:
                  cssZoomRatio === 1 ? "transform 150ms ease-out" : undefined,
              }}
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
                      scale={renderScale}
                      isNearViewport={isNearViewport(i + 1)}
                      estimatedHeight={estimatedHeight}
                    />
                  </div>
                ))}
            </div>
          </Document>
        </div>
      </div>
    )
  }
)
