# R2 storage + bug fixes — design

## Intent
Personal PDF library readable anywhere, without committing heavy PDFs to git.
PDFs are uploaded to and served from Cloudflare R2. Also fix known viewer bugs.

## Goals
- Upload button in sidebar: pick `.pdf`, progress bar, book appears in list when done.
- Book list comes from the R2 bucket; title read from PDF metadata at upload time and
  stored as object metadata (sidebar no longer downloads whole PDFs).
- Opening a book: server returns a short-lived presigned GET URL; react-pdf loads it
  (range requests, so big books open fast).
- Same filename → suffix added (`name-1.pdf`), never overwrite.
- Fix bugs: loading spinner never shows; wrong current page while scrolling; no way to
  open sidebar / TOC on mobile; side effect inside state updater; stale scroll position
  and stale doc ref when switching books; unawaited `pdf.destroy()`; duplicated
  `OutlineItem`; worker loaded from unpkg CDN; unused `oldScale`.

## Non-goals
- No user accounts, no delete/rename UI, no reading from `public/` anymore.

## Approaches
1. **Browser → R2 via presigned PUT; read via presigned GET (chosen).** Bypasses
   serverless body limits (~4.5MB on Vercel; current book is 17.5MB). Needs bucket CORS.
2. Upload through a Next.js route that streams to R2. No CORS for upload, but hits body
   limits and doubles traffic.
3. Proxy reads through a Next.js route. Hides bucket but all PDF bytes pass through the
   server; range handling must be reimplemented.

## Decisions
- SDK: `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, R2 S3 endpoint.
- Env: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`,
  optional `UPLOAD_PASSWORD` (user didn't say public vs private — my call: if set,
  upload requires it; if unset, upload is open).
- Objects under prefix `pdfs/`; title stored as `x-amz-meta-title` (URI-encoded).
- Worker self-hosted via `new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)`.
- README documents R2 setup + CORS JSON. Existing book removed from git; user re-uploads it.
