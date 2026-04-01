# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `pnpm dev` — start dev server with Turbopack
- `pnpm build` — production build
- `pnpm lint` — run ESLint
- `pnpm format` — format with Prettier
- `pnpm typecheck` — run TypeScript type checking (`tsc --noEmit`)

## Architecture

Next.js 16 app (App Router) with React 19, Tailwind CSS v4, and shadcn/ui (radix-luma style).

- `app/` — Next.js App Router pages and layouts. Uses RSC by default.
- `components/ui/` — shadcn/ui components. Add new ones with `npx shadcn@latest add <component>`.
- `components/` — app-level components (e.g., `theme-provider.tsx` wraps next-themes).
- `lib/utils.ts` — `cn()` helper (clsx + tailwind-merge).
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
