# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `pnpm dev` — start dev server with Turbopack
- `pnpm build` — production build
- `pnpm lint` — run ESLint
- `pnpm format` — format with Prettier
- `pnpm typecheck` — run TypeScript type checking (`tsc --noEmit`)
- `pnpm test` — run unit tests (Vitest, `lib/**/*.test.ts`)

## Architecture

Next.js 16 app (App Router) with React 19, Tailwind CSS v4, and shadcn/ui (radix-luma style).

- `app/` — Next.js App Router pages and layouts. Uses RSC by default.
- `app/api/pdfs/` — route handlers that list PDFs in Cloudflare R2 and hand out presigned upload/read URLs (the browser talks to R2 directly). Config via env, see `.env.example` and README.
- `components/ui/` — shadcn/ui components. Add new ones with `npx shadcn@latest add <component>`.
- `components/` — app-level components: `pdf-reader` (state), `pdf-viewer` (continuous scroll, lazy pages, zoom), `pdf-sidebar` + `pdf-upload`, `pdf-toc`, `theme-provider`.
- `lib/utils.ts` — `cn()` helper (clsx + tailwind-merge).
- `lib/` — also pure helpers with tests (`pdf-keys`, `zoom`, `current-page`, `upload-auth`), the server-only R2 client (`r2.ts`) and the self-hosted pdf.js worker setup (`pdf-worker.ts`).
- `hooks/` — custom React hooks.

Path alias: `@/*` maps to the project root.

## Code Style

- Prettier: no semicolons, double quotes, 2-space indent, trailing commas (es5), 80 char width.
- Prettier sorts Tailwind classes using `prettier-plugin-tailwindcss` (recognizes `cn` and `cva`).
- ESLint: Next.js core-web-vitals + TypeScript rules.

## UI Stack

- **Component library:** shadcn/ui with `radix-luma` style and `neutral` base color.
- **Icons:** HugeIcons (`@hugeicons/react` + `@hugeicons/core-free-icons`).
- **Theming:** next-themes with class-based dark mode. Press `d` to toggle in dev.
- **Fonts:** Geist (sans) and Geist Mono via `next/font/google`.
