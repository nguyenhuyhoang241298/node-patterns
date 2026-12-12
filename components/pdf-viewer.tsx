"use client"

import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react"
import { Document, Page } from "react-pdf"
import "react-pdf/dist/Page/AnnotationLayer.css"
import "react-pdf/dist/Page/TextLayer.css"
import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Loading03Icon,
  Remove01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { findPageAtOffset } from "@/lib/current-page"
import type { OutlineItem } from "@/lib/pdf-types"
import "@/lib/pdf-worker"
import type { pdfjs } from "@/lib/pdf-worker"
import {
  clampScale,
  DEFAULT_SCALE,
  fitWidthScale,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
} from "@/lib/zoom"

export interface PdfViewerHandle {
  scrollToPage: (page: number) => void
}

interface PdfViewerProps {
  ref?: Ref<PdfViewerHandle>
  /** R2 object key of the PDF; the viewer should be remounted (React `key`) when it changes */
  file: string | null
  onLoadSuccess: (data: { numPages: number; outline: OutlineItem[] }) => void
  onDocumentRef?: (pdf: pdfjs.PDFDocumentProxy | null) => void
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  toolbarStart?: ReactNode
  toolbarEnd?: ReactNode
}

const OVERSCAN = 5
const ZOOM_DEBOUNCE_MS = 200
const SMOOTH_SCROLL_MAX_PAGES = 10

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

type SourceState = { url: string } | { error: string } | null

export function PdfViewer({
  ref,
  file,
  onLoadSuccess,
  onDocumentRef,
  currentPage,
  totalPages,
  onPageChange,
  toolbarStart,
  toolbarEnd,
}: PdfViewerProps) {
  const [source, setSource] = useState<SourceState>(null)
  const [docLoaded, setDocLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pageInputValue, setPageInputValue] = useState("")
  // renderScale = actual react-pdf scale (crisp render)
  // visualScale = CSS transform scale (smooth animation during pinch)
  const [renderScale, setRenderScale] = useState(DEFAULT_SCALE)
  const [visualScale, setVisualScale] = useState(DEFAULT_SCALE)
  const visualScaleRef = useRef(DEFAULT_SCALE)
  const [nearPages, setNearPages] = useState<Set<number>>(() => new Set([1]))
  const [pageHeight, setPageHeight] = useState(1056)
  const containerRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map())
  const zoomDebounceRef = useRef<ReturnType<typeof setTimeout>>(null)

  // Resolve the R2 key to a short-lived signed URL
  useEffect(() => {
    if (!file) return
    let cancelled = false
    fetch(`/api/pdfs/url?key=${encodeURIComponent(file)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.url) {
          throw new Error(data.error ?? `Lỗi HTTP ${res.status}`)
        }
        return { url: data.url as string }
      })
      .catch((e: unknown) => ({
        error: e instanceof Error ? e.message : "Không lấy được link PDF",
      }))
      .then((next) => {
        if (!cancelled) setSource(next)
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const sourceError = source && "error" in source ? source.error : null
  const url = source && "url" in source ? source.url : null
  const error = sourceError ?? loadError
  const loading = Boolean(file) && !error && !docLoaded

  const handleDocumentLoadSuccess = useCallback(
    async (pdf: pdfjs.PDFDocumentProxy) => {
      const outline = (await pdf.getOutline()) ?? []
      onLoadSuccess({
        numPages: pdf.numPages,
        outline: outline as unknown as OutlineItem[],
      })
      onDocumentRef?.(pdf)
      const page = await pdf.getPage(1)
      const viewport = page.getViewport({ scale: 1 })
      const scale = fitWidthScale(
        containerRef.current?.clientWidth ?? 0,
        viewport.width
      )
      visualScaleRef.current = scale
      setRenderScale(scale)
      setVisualScale(scale)
      setPageHeight(viewport.height)
      setDocLoaded(true)
    },
    [onLoadSuccess, onDocumentRef]
  )

  const handleDocumentLoadError = useCallback((e: Error) => {
    setLoadError(`Không mở được PDF: ${e.message}`)
  }, [])

  const markNear = useCallback(
    (page: number) => {
      setNearPages((prev) => {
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
    },
    [totalPages]
  )

  /** Top of each page in the container's scroll coordinates (includes CSS zoom) */
  const measurePageTops = useCallback((): number[] => {
    const container = containerRef.current
    if (!container) return []
    const base = container.getBoundingClientRect().top - container.scrollTop
    const tops: number[] = []
    for (let i = 1; i <= totalPages; i++) {
      const el = pageRefs.current.get(i)
      if (!el) break
      tops.push(el.getBoundingClientRect().top - base)
    }
    return tops
  }, [totalPages])

  const scrollToPage = useCallback(
    (page: number) => {
      const el = pageRefs.current.get(page)
      if (!el) return
      markNear(page)
      const smooth = Math.abs(page - currentPage) <= SMOOTH_SCROLL_MAX_PAGES
      requestAnimationFrame(() => {
        el.scrollIntoView({
          behavior: smooth ? "smooth" : "auto",
          block: "start",
        })
      })
      onPageChange(page)
    },
    [markNear, onPageChange, currentPage]
  )

  useImperativeHandle(ref, () => ({ scrollToPage }), [scrollToPage])

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return
    const page = parseInt(pageInputValue, 10)
    if (page >= 1 && page <= totalPages) {
      scrollToPage(page)
    }
    setPageInputValue("")
  }

  // Commit zoom: re-render at newScale, keeping the reading position inside the current page
  const commitZoom = useCallback(
    (newScale: number) => {
      const container = containerRef.current
      const pageEl = pageRefs.current.get(currentPage)
      let fraction = 0
      if (container && pageEl) {
        const containerTop = container.getBoundingClientRect().top
        const rect = pageEl.getBoundingClientRect()
        fraction = rect.height > 0 ? (containerTop - rect.top) / rect.height : 0
      }

      markNear(currentPage)
      visualScaleRef.current = newScale
      setRenderScale(newScale)
      setVisualScale(newScale)

      requestAnimationFrame(() => {
        const after = pageRefs.current.get(currentPage)
        if (!container || !after) return
        const containerTop = container.getBoundingClientRect().top
        const rect = after.getBoundingClientRect()
        container.scrollTop += rect.top - containerTop + fraction * rect.height
      })
    },
    [currentPage, markNear]
  )

  // Pinch-to-zoom on trackpad (Ctrl+wheel): animate with CSS, re-render after a pause
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()

      const next = clampScale(visualScaleRef.current - e.deltaY * 0.01)
      visualScaleRef.current = next
      setVisualScale(next)

      if (zoomDebounceRef.current) clearTimeout(zoomDebounceRef.current)
      zoomDebounceRef.current = setTimeout(() => {
        commitZoom(visualScaleRef.current)
      }, ZOOM_DEBOUNCE_MS)
    }

    container.addEventListener("wheel", handleWheel, { passive: false })
    return () => container.removeEventListener("wheel", handleWheel)
  }, [commitZoom])

  useEffect(
    () => () => {
      if (zoomDebounceRef.current) clearTimeout(zoomDebounceRef.current)
    },
    []
  )

  const zoomIn = () => commitZoom(clampScale(renderScale + ZOOM_STEP))
  const zoomOut = () => commitZoom(clampScale(renderScale - ZOOM_STEP))

  // Current page = page at the top of the viewport (rAF-throttled)
  useEffect(() => {
    const container = containerRef.current
    if (!container || totalPages === 0) return

    let frame = 0
    const update = () => {
      frame = 0
      const tops = measurePageTops()
      if (tops.length === 0) return
      onPageChange(findPageAtOffset(tops, container.scrollTop + 8))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    container.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      container.removeEventListener("scroll", onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [totalPages, measurePageTops, onPageChange])

  // Track pages near the viewport so only those render a real <Page>
  useEffect(() => {
    if (!containerRef.current || totalPages === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        setNearPages((prev) => {
          const next = new Set(prev)
          let changed = false
          for (const entry of entries) {
            const pageNum = Number(entry.target.getAttribute("data-page"))
            if (!pageNum) continue
            if (entry.isIntersecting && !next.has(pageNum)) {
              next.add(pageNum)
              changed = true
            } else if (!entry.isIntersecting && next.has(pageNum)) {
              next.delete(pageNum)
              changed = true
            }
          }
          return changed ? next : prev
        })
      },
      { root: containerRef.current, rootMargin: "100% 0px", threshold: 0 }
    )

    for (const [, el] of pageRefs.current) {
      observer.observe(el)
    }

    return () => observer.disconnect()
  }, [totalPages])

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

  const isNearViewport = (page: number) => {
    for (const v of nearPages) {
      if (Math.abs(page - v) <= OVERSCAN) return true
    }
    return false
  }

  const estimatedHeight = pageHeight * renderScale
  // CSS transform ratio for smooth visual zoom during pinch
  const cssZoomRatio = visualScale / renderScale
  const hasDoc = totalPages > 0

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      {/* Navigation bar */}
      <div className="flex items-center gap-1 border-b px-2 py-2 sm:gap-2 sm:px-4">
        {toolbarStart}

        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Trang trước"
          onClick={() => scrollToPage(currentPage - 1)}
          disabled={!hasDoc || currentPage <= 1}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} />
        </Button>

        <span className="text-sm whitespace-nowrap text-muted-foreground">
          {hasDoc ? `${currentPage} / ${totalPages}` : "–"}
        </span>

        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Trang sau"
          onClick={() => scrollToPage(currentPage + 1)}
          disabled={!hasDoc || currentPage >= totalPages}
        >
          <HugeiconsIcon icon={ArrowRight01Icon} />
        </Button>

        <Input
          className="w-20"
          placeholder="Đi đến..."
          aria-label="Đi đến trang"
          value={pageInputValue}
          onChange={(e) => setPageInputValue(e.target.value)}
          onKeyDown={handlePageInputKeyDown}
          disabled={!hasDoc}
          type="number"
          min={1}
          max={totalPages}
        />

        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Thu nhỏ"
            onClick={zoomOut}
            disabled={!hasDoc || renderScale <= ZOOM_MIN}
          >
            <HugeiconsIcon icon={Remove01Icon} />
          </Button>

          <span className="hidden w-12 text-center text-sm text-muted-foreground sm:inline">
            {Math.round(visualScale * 100)}%
          </span>

          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Phóng to"
            onClick={zoomIn}
            disabled={!hasDoc || renderScale >= ZOOM_MAX}
          >
            <HugeiconsIcon icon={Add01Icon} />
          </Button>

          {toolbarEnd}
        </div>
      </div>

      {/* PDF content — continuous scroll with lazy rendering */}
      <div ref={containerRef} className="flex-1 overflow-auto">
        {!file && (
          <div className="flex h-full items-center justify-center p-8 text-muted-foreground">
            Chọn một file PDF để xem
          </div>
        )}
        {loading && (
          <div className="flex items-center justify-center gap-2 p-8 text-muted-foreground">
            <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
            Đang tải...
          </div>
        )}
        {error && (
          <div className="p-8 text-center text-sm text-destructive">
            {error}
          </div>
        )}
        {url && !loadError && (
          <Document
            file={url}
            onLoadSuccess={handleDocumentLoadSuccess}
            onLoadError={handleDocumentLoadError}
            loading={null}
            error={null}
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
              {Array.from({ length: totalPages }, (_, i) => (
                <div
                  key={i + 1}
                  ref={setPageRef(i + 1)}
                  data-page={i + 1}
                  className="flex justify-center-safe border-b border-muted py-4"
                  style={{
                    contentVisibility: "auto",
                    containIntrinsicHeight: `auto ${estimatedHeight}px`,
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
        )}
      </div>
    </div>
  )
}
