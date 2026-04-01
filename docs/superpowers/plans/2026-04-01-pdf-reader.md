# PDF Reader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a PDF reader web app with 3-column layout: sidebar (PDF list), viewer (react-pdf), and TOC (outline from PDF metadata), with dark/light mode toggle.

**Architecture:** Client-side PDF rendering with `react-pdf`. API route scans `public/` for PDF files. PDF metadata (title) and outline (bookmarks) extracted via `pdfjs-dist` on the client. shadcn/ui sidebar for navigation, scroll-area for TOC.

**Tech Stack:** Next.js 16, React 19, react-pdf 10, shadcn/ui (radix-luma), next-themes, Tailwind CSS v4, HugeIcons

---

### File Structure

```
app/
  layout.tsx              -- Modify: wrap with SidebarProvider
  page.tsx                -- Rewrite: main PDF reader page (client component)
  api/pdfs/route.ts       -- Create: API to list PDF files from public/

components/
  pdf-sidebar.tsx         -- Create: left sidebar with PDF list + theme toggle
  pdf-viewer.tsx          -- Create: PDF renderer with navigation bar
  pdf-toc.tsx             -- Create: right panel showing PDF outline tree

  ui/sidebar.tsx          -- Create (via shadcn CLI)
  ui/input.tsx            -- Create (via shadcn CLI)
  ui/scroll-area.tsx      -- Create (via shadcn CLI)
  ui/separator.tsx        -- Create (via shadcn CLI)
  ui/tooltip.tsx          -- Create (via shadcn CLI)
  ui/skeleton.tsx         -- Create (via shadcn CLI)
  ui/sheet.tsx            -- Create (via shadcn CLI)

hooks/use-mobile.ts       -- Create (via shadcn CLI, sidebar dependency)
```

---

### Task 1: Install dependencies and shadcn components

**Files:**
- Modify: `package.json`
- Create (via CLI): `components/ui/sidebar.tsx`, `components/ui/input.tsx`, `components/ui/scroll-area.tsx`, `components/ui/separator.tsx`, `components/ui/tooltip.tsx`, `components/ui/skeleton.tsx`, `components/ui/sheet.tsx`, `hooks/use-mobile.ts`

- [ ] **Step 1: Install react-pdf**

```bash
pnpm add react-pdf
```

Expected: `react-pdf` and `pdfjs-dist` added to `package.json` dependencies.

- [ ] **Step 2: Add shadcn components**

```bash
npx shadcn@latest add sidebar scroll-area
```

This installs: sidebar, input, separator, tooltip, skeleton, sheet, scroll-area, and hooks/use-mobile.ts.

Expected: Components created in `components/ui/`, hook in `hooks/`.

- [ ] **Step 3: Verify installation**

```bash
pnpm typecheck
```

Expected: No type errors.

- [ ] **Step 4: Commit**

```bash
git add package.json pnpm-lock.yaml components/ui/ hooks/
git commit -m "feat: add react-pdf and shadcn sidebar/scroll-area components"
```

---

### Task 2: Create API route to list PDF files

**Files:**
- Create: `app/api/pdfs/route.ts`

- [ ] **Step 1: Create the API route**

Create `app/api/pdfs/route.ts`:

```typescript
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { NextResponse } from "next/server"

export async function GET() {
  const publicDir = join(process.cwd(), "public")
  const entries = await readdir(publicDir)
  const files = entries.filter((f) => f.toLowerCase().endsWith(".pdf"))
  return NextResponse.json({ files })
}
```

- [ ] **Step 2: Verify it works**

```bash
pnpm dev &
sleep 3
curl http://localhost:3000/api/pdfs
kill %1
```

Expected: `{"files":["Node-js-Design-Patterns-Fourth-Edition-....pdf"]}`

- [ ] **Step 3: Commit**

```bash
git add app/api/pdfs/route.ts
git commit -m "feat: add API route to list PDF files from public/"
```

---

### Task 3: Create PDF viewer component

**Files:**
- Create: `components/pdf-viewer.tsx`

- [ ] **Step 1: Create the PDF viewer component**

Create `components/pdf-viewer.tsx`:

```tsx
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
import { HugeIcon } from "@hugeicons/react"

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
  onLoadSuccess: (data: {
    numPages: number
    outline: OutlineItem[]
  }) => void
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export function PdfViewer({
  file,
  onLoadSuccess,
  currentPage,
  totalPages,
  onPageChange,
}: PdfViewerProps) {
  const [pageInputValue, setPageInputValue] = useState("")
  const [loading, setLoading] = useState(false)

  const handleDocumentLoadSuccess = useCallback(
    async (pdf: { numPages: number; getOutline: () => Promise<OutlineItem[] | null> }) => {
      const outline = (await pdf.getOutline()) ?? []
      onLoadSuccess({ numPages: pdf.numPages, outline })
      setLoading(false)
    },
    [onLoadSuccess]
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
          <HugeIcon icon={ArrowLeft01Icon} />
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
          <HugeIcon icon={ArrowRight01Icon} />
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
              <HugeIcon icon={Loading03Icon} className="animate-spin" />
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
```

- [ ] **Step 2: Verify types**

```bash
pnpm typecheck
```

Expected: No type errors (or only pre-existing ones).

- [ ] **Step 3: Commit**

```bash
git add components/pdf-viewer.tsx
git commit -m "feat: add PDF viewer component with page navigation"
```

---

### Task 4: Create PDF TOC component

**Files:**
- Create: `components/pdf-toc.tsx`

- [ ] **Step 1: Create the TOC component**

Create `components/pdf-toc.tsx`:

```tsx
"use client"

import { useCallback } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

interface OutlineItem {
  title: string
  dest: string | unknown[] | null
  items: OutlineItem[]
}

interface PdfTocProps {
  outline: OutlineItem[]
  onNavigate: (dest: OutlineItem["dest"]) => void
}

function TocItem({
  item,
  depth,
  onNavigate,
}: {
  item: OutlineItem
  depth: number
  onNavigate: (dest: OutlineItem["dest"]) => void
}) {
  return (
    <li>
      <button
        className={cn(
          "w-full truncate rounded-md px-2 py-1 text-left text-sm hover:bg-accent",
          depth > 0 && "text-muted-foreground"
        )}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        onClick={() => onNavigate(item.dest)}
        title={item.title}
      >
        {item.title}
      </button>
      {item.items.length > 0 && (
        <ul>
          {item.items.map((child, i) => (
            <TocItem
              key={i}
              item={child}
              depth={depth + 1}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export function PdfToc({ outline, onNavigate }: PdfTocProps) {
  if (outline.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-sm text-muted-foreground">
        Không có mục lục
      </div>
    )
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-2">
        <h3 className="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Mục lục
        </h3>
        <ul className="space-y-0.5">
          {outline.map((item, i) => (
            <TocItem key={i} item={item} depth={0} onNavigate={onNavigate} />
          ))}
        </ul>
      </div>
    </ScrollArea>
  )
}
```

- [ ] **Step 2: Verify types**

```bash
pnpm typecheck
```

Expected: No type errors.

- [ ] **Step 3: Commit**

```bash
git add components/pdf-toc.tsx
git commit -m "feat: add PDF table of contents component"
```

---

### Task 5: Create PDF sidebar component

**Files:**
- Create: `components/pdf-sidebar.tsx`

- [ ] **Step 1: Create the sidebar component**

Create `components/pdf-sidebar.tsx`:

```tsx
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
import { HugeIcon } from "@hugeicons/react"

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
              (metadata.info as Record<string, string>)?.Title || formatFilename(filename)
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
          <HugeIcon icon={Book01Icon} className="size-5" />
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
                    <HugeIcon icon={Pdf01Icon} />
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
          <HugeIcon
            icon={resolvedTheme === "dark" ? Sun01Icon : Moon02Icon}
          />
          {resolvedTheme === "dark" ? "Chế độ sáng" : "Chế độ tối"}
        </Button>
      </SidebarFooter>
    </Sidebar>
  )
}
```

- [ ] **Step 2: Verify types**

```bash
pnpm typecheck
```

Expected: No type errors.

- [ ] **Step 3: Commit**

```bash
git add components/pdf-sidebar.tsx
git commit -m "feat: add PDF sidebar with file list and theme toggle"
```

---

### Task 6: Wire up the main page and layout

**Files:**
- Modify: `app/layout.tsx`
- Rewrite: `app/page.tsx`

- [ ] **Step 1: Update layout.tsx to include SidebarProvider**

Modify `app/layout.tsx` to wrap children with `SidebarProvider`:

```tsx
import { Geist, Geist_Mono } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        geist.variable
      )}
    >
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
```

Note: `SidebarProvider` wraps at the page level, not the layout level, because it is a client component and the layout is a server component. This avoids making the root layout a client component.

- [ ] **Step 2: Rewrite page.tsx as the main PDF reader**

Rewrite `app/page.tsx`:

```tsx
"use client"

import { useState, useCallback, useRef } from "react"
import { pdfjs } from "react-pdf"
import { SidebarProvider } from "@/components/ui/sidebar"
import { PdfSidebar } from "@/components/pdf-sidebar"
import { PdfViewer } from "@/components/pdf-viewer"
import { PdfToc } from "@/components/pdf-toc"

interface OutlineItem {
  title: string
  dest: string | unknown[] | null
  items: OutlineItem[]
}

export default function Page() {
  const [currentFile, setCurrentFile] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [outline, setOutline] = useState<OutlineItem[]>([])
  const pdfDocRef = useRef<pdfjs.PDFDocumentProxy | null>(null)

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

  const handleTocNavigate = useCallback(
    async (dest: OutlineItem["dest"]) => {
      if (!dest || !pdfDocRef.current) return

      try {
        let explicitDest: unknown[]
        if (typeof dest === "string") {
          explicitDest = await pdfDocRef.current.getDestination(dest) as unknown[]
        } else {
          explicitDest = dest
        }

        if (!explicitDest) return

        const ref = explicitDest[0] as { num: number; gen: number }
        const pageIndex = await pdfDocRef.current.getPageIndex(ref)
        setCurrentPage(pageIndex + 1)
      } catch {
        // If destination resolution fails, ignore silently
      }
    },
    []
  )

  const handleDocumentRef = useCallback(
    (pdf: pdfjs.PDFDocumentProxy | null) => {
      pdfDocRef.current = pdf
    },
    []
  )

  return (
    <SidebarProvider>
      <div className="flex h-svh w-full">
        <PdfSidebar
          currentFile={currentFile}
          onFileSelect={handleFileSelect}
        />

        <PdfViewer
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
```

- [ ] **Step 3: Update PdfViewer to expose document ref**

The `PdfViewer` component from Task 3 needs an additional `onDocumentRef` prop to allow the parent to resolve TOC destinations. Update the `PdfViewerProps` interface and `handleDocumentLoadSuccess`:

Add to `PdfViewerProps`:

```typescript
onDocumentRef?: (pdf: pdfjs.PDFDocumentProxy | null) => void
```

Update `handleDocumentLoadSuccess` in `PdfViewer`:

```typescript
const handleDocumentLoadSuccess = useCallback(
  async (pdf: pdfjs.PDFDocumentProxy & { numPages: number; getOutline: () => Promise<OutlineItem[] | null> }) => {
    const outline = (await pdf.getOutline()) ?? []
    onLoadSuccess({ numPages: pdf.numPages, outline })
    onDocumentRef?.(pdf)
    setLoading(false)
  },
  [onLoadSuccess, onDocumentRef]
)
```

And add cleanup when file changes (in effect or by passing null when unmounting).

- [ ] **Step 4: Verify the app runs**

```bash
pnpm dev
```

Open `http://localhost:3000` in the browser. Expected:
- Left sidebar shows the PDF file with its metadata title
- Clicking the PDF loads it in the center viewer
- TOC appears on the right with outline items (if PDF has bookmarks)
- Navigation bar shows page controls
- Dark/light toggle works in sidebar footer

- [ ] **Step 5: Verify types**

```bash
pnpm typecheck
```

Expected: No type errors.

- [ ] **Step 6: Commit**

```bash
git add app/layout.tsx app/page.tsx components/pdf-viewer.tsx
git commit -m "feat: wire up PDF reader with sidebar, viewer, and TOC"
```

---

### Task 7: Polish and verify

**Files:**
- Possibly modify: any component for small fixes found during testing

- [ ] **Step 1: Run linter**

```bash
pnpm lint
```

Fix any lint errors found.

- [ ] **Step 2: Run formatter**

```bash
pnpm format
```

- [ ] **Step 3: Run type check**

```bash
pnpm typecheck
```

- [ ] **Step 4: Manual testing checklist**

Open `http://localhost:3000` and verify:

1. Sidebar loads with PDF list (title from metadata, not filename)
2. First PDF auto-selected on load
3. PDF renders in center viewer
4. Page navigation works (prev/next buttons)
5. Page input jump works (type number, press Enter)
6. TOC shows outline from PDF bookmarks
7. Clicking TOC item navigates to correct page
8. Dark/light toggle button works
9. Press `d` hotkey toggles theme
10. "Không có mục lục" shows if PDF has no outline
11. Responsive: TOC hides on small screens (< lg breakpoint)

- [ ] **Step 5: Commit any fixes**

```bash
git add -A
git commit -m "chore: lint, format, and polish PDF reader"
```
