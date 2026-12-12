# R2 Storage + Bug Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store/serve PDFs from Cloudflare R2 with an upload UI, and fix the viewer bugs.

**Architecture:** Next.js route handlers talk to R2 via the S3 API and only hand out presigned
URLs; the browser PUTs uploads and GETs PDFs directly from R2. Pure logic (key naming, title
encoding, password check, current-page detection) lives in `lib/` and is unit tested with Vitest.

**Tech Stack:** Next.js 16, React 19, react-pdf 10, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-12-r2-storage-and-bugfixes-design.md`

## Global Constraints
- Env: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, optional `UPLOAD_PASSWORD`.
- Endpoint `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, region `auto`.
- Object prefix `pdfs/`; title in metadata key `title`, value `encodeURIComponent(title)`.
- Never overwrite: duplicate name → `name-1.pdf`, `name-2.pdf`, …
- Max upload 200 MB; content type `application/pdf`; presigned URLs expire in 3600 s.
- Code style per CLAUDE.md (Prettier, no semicolons). UI copy in Vietnamese like the existing UI.

## Review Focus
- Filenames with spaces, Vietnamese diacritics, `#`/`?`/`%` → sanitized to a safe key; title keeps the original text (Task 1 test).
- `key` query param outside `pdfs/` or containing `..` → 400, no URL signed (Task 2 test via `isValidPdfKey`).
- Missing R2 env vars → API returns 500 with a message naming the missing vars; UI shows the message instead of an endless spinner (Task 2 `missingR2Env` test).
- Non-PDF or >200 MB file → rejected before upload with a message (Task 1 `validateUpload` test).
- Fast scrolling / jumping to the last page → current page indicator equals the page at the viewport top (Task 4 test).

---

### Task 1: Test setup + pure helpers

**Files:**
- Modify: `package.json` (add `vitest` devDep, script `"test": "vitest run"`)
- Create: `lib/pdf-types.ts`, `lib/pdf-keys.ts`, `lib/upload-auth.ts`
- Test: `lib/pdf-keys.test.ts`, `lib/upload-auth.test.ts`

**Interfaces:**
- Produces:
  - `lib/pdf-types.ts`: `OutlineItem { title: string; dest: string | unknown[] | null; items: OutlineItem[] }`, `PdfInfo { key: string; title: string; size: number; uploadedAt: string }`
  - `PDF_PREFIX = "pdfs/"`, `MAX_UPLOAD_BYTES = 200 * 1024 * 1024`
  - `sanitizeFilename(name: string): string` — strip diacritics (NFD), lowercase-insensitive keep `[a-zA-Z0-9._-]`, other runs → `-`, ensure `.pdf` ending, never empty (`document.pdf`)
  - `uniqueKey(filename: string, existingKeys: Set<string>): string` — returns `pdfs/<name>.pdf` or first free `pdfs/<name>-N.pdf`
  - `isValidPdfKey(key: string): boolean` — starts with `pdfs/`, ends `.pdf`, no `..`, no `/` after prefix
  - `encodeTitle(t: string): string` / `decodeTitle(s: string): string` (decode falls back to raw on error)
  - `titleFromFilename(name: string): string` — strip `.pdf`, `-`/`_` → space
  - `validateUpload(file: { name: string; size: number; type: string }): string | null` — Vietnamese error or null
  - `lib/upload-auth.ts`: `checkUploadPassword(provided: string | null, expected: string | undefined): boolean` — true if expected empty/undefined; else `timingSafeEqual` on sha256 digests

- [ ] **Step 1: Write failing tests**
```ts
expect(sanitizeFilename("Sách Node #1?.PDF")).toBe("Sach-Node-1.pdf")
expect(sanitizeFilename("???.pdf")).toBe("document.pdf")
expect(uniqueKey("a.pdf", new Set())).toBe("pdfs/a.pdf")
expect(uniqueKey("a.pdf", new Set(["pdfs/a.pdf", "pdfs/a-1.pdf"]))).toBe("pdfs/a-2.pdf")
expect(isValidPdfKey("pdfs/a.pdf")).toBe(true)
expect(isValidPdfKey("pdfs/../x.pdf")).toBe(false)
expect(isValidPdfKey("other/a.pdf")).toBe(false)
expect(isValidPdfKey("pdfs/sub/a.pdf")).toBe(false)
expect(decodeTitle(encodeTitle("Mẫu thiết kế"))).toBe("Mẫu thiết kế")
expect(decodeTitle("%E0%A4%A")).toBe("%E0%A4%A")
expect(validateUpload({ name: "a.txt", size: 1, type: "text/plain" })).not.toBeNull()
expect(validateUpload({ name: "a.pdf", size: MAX_UPLOAD_BYTES + 1, type: "application/pdf" })).not.toBeNull()
expect(validateUpload({ name: "a.pdf", size: 10, type: "application/pdf" })).toBeNull()
expect(checkUploadPassword(null, undefined)).toBe(true)
expect(checkUploadPassword("x", "secret")).toBe(false)
expect(checkUploadPassword("secret", "secret")).toBe(true)
```
- [ ] **Step 2:** `pnpm test` → FAIL (modules missing)
- [ ] **Step 3:** Implement the helpers above.
- [ ] **Step 4:** `pnpm test` → PASS
- [ ] **Step 5:** Commit `feat: add pdf key/title helpers and upload auth`

### Task 2: R2 client + API routes

**Files:**
- Modify: `package.json` (add `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
- Create: `lib/r2.ts`, `app/api/pdfs/upload-url/route.ts`, `app/api/pdfs/url/route.ts`
- Replace: `app/api/pdfs/route.ts`
- Test: `lib/r2.test.ts`

**Interfaces:**
- Consumes: Task 1 helpers.
- Produces:
  - `missingR2Env(env: Record<string, string | undefined>): string[]`
  - `getR2(): { client: S3Client; bucket: string }` (throws `Error` listing missing vars)
  - `GET /api/pdfs` → `{ files: PdfInfo[]; uploadRequiresPassword: boolean }` (ListObjectsV2 on prefix, HeadObject each for title; sorted by title) or `{ error }` 500
  - `POST /api/pdfs/upload-url` body `{ filename, title, size }`, header `x-upload-password` → `{ key, url, headers: Record<string,string> }`; 401 wrong password; 400 invalid (uses `validateUpload` with type `application/pdf`). Signs PutObject with `ContentType: application/pdf`, `ContentLength`, `Metadata: { title: encodeTitle(title) }`; returned `headers` are exactly the ones the browser must send (`Content-Type`, `x-amz-meta-title`).
  - `GET /api/pdfs/url?key=` → `{ url }`; 400 if `!isValidPdfKey(key)`
  - All three: `export const dynamic = "force-dynamic"`; R2 errors → 500 `{ error: message }`.

- [ ] **Step 1:** Test: `missingR2Env({R2_BUCKET:"b"})` equals `["R2_ACCOUNT_ID","R2_ACCESS_KEY_ID","R2_SECRET_ACCESS_KEY"]`; full env → `[]`.
- [ ] **Step 2:** `pnpm test` → FAIL
- [ ] **Step 3:** Implement `lib/r2.ts` and routes.
- [ ] **Step 4:** `pnpm test && pnpm typecheck` → PASS
- [ ] **Step 5:** Commit `feat: serve and upload PDFs via Cloudflare R2`

### Task 3: Upload UI + sidebar from R2

**Files:**
- Create: `components/pdf-upload.tsx`
- Modify: `components/pdf-sidebar.tsx`, `components/pdf-reader.tsx`

**Interfaces:**
- Consumes: `/api/pdfs*`, `PdfInfo`, `validateUpload`, `titleFromFilename`.
- Produces: `<PdfUpload requiresPassword: boolean; onUploaded(key: string) => void />`; sidebar `onFileSelect(key: string)`; `currentFile` is now an R2 key.

- [ ] **Step 1:** `PdfUpload`: hidden `<input type=file accept="application/pdf">` + button "Tải lên PDF". On pick: `validateUpload`; read title via `pdfjs.getDocument({data}).getMetadata()` (fallback `titleFromFilename`), `await destroy()`; if `requiresPassword` and no `sessionStorage["uploadPassword"]`, `window.prompt("Mật khẩu tải lên")`; POST upload-url; PUT via `XMLHttpRequest` with returned headers, showing `%` progress; on 401 clear stored password. Errors shown inline (text-destructive).
- [ ] **Step 2:** Sidebar: fetch `/api/pdfs`, render list from `files` (no PDF downloads), show `error` text if present, loading skeleton while fetching, `PdfUpload` in header; `onUploaded` refetches and selects the new key.
- [ ] **Step 3:** `pnpm typecheck && pnpm lint` → clean
- [ ] **Step 4:** Commit `feat: upload PDFs from the sidebar`

### Task 4: Viewer and reader bug fixes

**Files:**
- Create: `lib/current-page.ts`, `lib/pdf-worker.ts`
- Test: `lib/current-page.test.ts`
- Modify: `components/pdf-viewer.tsx`, `components/pdf-reader.tsx`, `components/pdf-toc.tsx`

**Interfaces:**
- Produces: `findPageAtOffset(pageTops: number[], y: number): number` — 1-based page whose top ≤ y (binary search; y above first → 1).
- Consumes: `OutlineItem` from `lib/pdf-types.ts` (remove the 3 local copies).

- [ ] **Step 1:** Tests: `findPageAtOffset([0,100,200], 0)===1`, `(…,150)===2`, `(…,99999)===3`, `(…,-5)===1`, `([],0)===1`.
- [ ] **Step 2:** `pnpm test` → FAIL
- [ ] **Step 3:** Implement and wire fixes:
  - Viewer resolves `file` key → presigned URL via `/api/pdfs/url` (memo `{ url }` object so Document doesn't reload); shows error text on failure.
  - Loading: `loading` state set true when url/file changes, false in `onLoadSuccess`/`onLoadError`; render error message on `onLoadError` (remove invalid `onLoadStart`).
  - Current page: rAF-throttled `scroll` listener computes `findPageAtOffset(page offsetTops, scrollTop + 8)`; IntersectionObserver only maintains a persistent near-viewport set (add/delete per entry, not replace).
  - Pinch: debounce timer calls `commitZoom(visualScaleRef.current)` (ref mirrors state) — no side effect inside a setState updater. Remove unused `oldScale`; use the existing renderScale in offset math correctly.
  - On file change: reset scroll to top, visible set to `{1}`, page height; reader clears `pdfDocRef` and outline in `handleFileSelect`.
  - Replace `forwardRef` with React 19 `ref` prop.
  - `lib/pdf-worker.ts`: `pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()`; imported by viewer and upload (add `pdfjs-dist` matching react-pdf's version as a direct dep if resolution needs it).
  - Mobile: header in viewer shows `SidebarTrigger`; TOC button (lg:hidden) opens a `Sheet` with `PdfToc`, closing on navigate.
- [ ] **Step 4:** `pnpm test && pnpm typecheck && pnpm lint && pnpm build` → all pass
- [ ] **Step 5:** Commit `fix: viewer loading, current page, mobile nav, zoom side effects`

### Task 5: Docs + remove bundled PDF
- [ ] **Step 1:** README: setup (`pnpm i`, `.env.local` vars), R2 bucket CORS JSON (AllowedOrigins your origins, methods GET/PUT/HEAD, AllowedHeaders `*`, ExposeHeaders `ETag, Content-Length, Content-Range, Accept-Ranges`), how to upload the existing book. Add `.env.example`.
- [ ] **Step 2:** `git rm` the PDF in `public/`; update CLAUDE.md architecture lines.
- [ ] **Step 3:** Commit `docs: R2 setup; remove bundled PDF`
