# PDF Reader Web App - Design Spec

## Overview

Trang web hiển thị và đọc file PDF từ thư mục `public/`. Giao diện 3 cột: sidebar trái (danh sách PDF), viewer giữa (render PDF), TOC phải (outline/bookmarks từ metadata PDF).

## Tech Stack

- Next.js 16 (App Router) + React 19
- `react-pdf` + `pdfjs-dist` cho rendering và trích xuất metadata/outline
- shadcn/ui (radix-luma style) cho UI components
- next-themes cho dark/light mode (đã có sẵn)
- Tailwind CSS v4

## Layout

```
┌─────────────┬──────────────────────────┬─────────────┐
│  Sidebar    │      PDF Viewer          │    TOC      │
│  (trái)     │      (giữa)             │   (phải)    │
│             │                          │             │
│ - Danh sách │  - Render từng trang     │ - Outline   │
│   PDF       │  - Thanh điều hướng      │   từ PDF    │
│             │    (số trang, prev/next)  │   metadata  │
│ - Nút       │                          │ - Click để  │
│   dark/light│                          │   nhảy trang│
└─────────────┴──────────────────────────┴─────────────┘
```

## Architecture

### File Structure

```
app/
  layout.tsx            -- Root layout (đã có, ThemeProvider)
  page.tsx              -- Trang chính, client component, quản lý state
  api/pdfs/route.ts     -- API route: đọc thư mục public/, trả danh sách PDF

components/
  pdf-sidebar.tsx       -- Sidebar trái: danh sách PDF + nút dark/light toggle
  pdf-viewer.tsx        -- Viewer: react-pdf Document + Page + thanh điều hướng
  pdf-toc.tsx           -- TOC: render outline dạng cây từ PDF metadata
```

### Components

#### `pdf-sidebar.tsx`

- Dùng shadcn Sidebar component
- Hiển thị danh sách PDF lấy từ API `/api/pdfs`
- Tên hiển thị: lấy từ PDF metadata (title), fallback về tên file (bỏ `.pdf`, thay `-` bằng khoảng trắng)
- PDF đang được xem: highlight active
- Footer: nút toggle dark/light mode (icon sun/moon)

#### `pdf-viewer.tsx`

- Dùng `react-pdf` components: `<Document>` và `<Page>`
- Thanh điều hướng phía trên:
  - Nút Previous / Next
  - Input nhập số trang (nhảy nhanh)
  - Hiển thị "Trang X / Y"
- Khi PDF load xong (`onLoadSuccess`): lấy tổng số trang + trích xuất outline
- Hiển thị loading spinner khi đang tải PDF

#### `pdf-toc.tsx`

- Nhận outline data từ parent component
- Render dạng nested list (cây) cho các mục con
- Click mục -> nhảy đến trang tương ứng
- Nếu PDF không có outline: hiển thị "Không có mục lục"
- Dùng shadcn ScrollArea để scroll

### API Route

#### `GET /api/pdfs`

- Dùng `fs.readdir` đọc thư mục `public/`
- Filter file có đuôi `.pdf`
- Trả về mảng tên file: `{ files: ["file1.pdf", "file2.pdf"] }`

### Data Flow

1. App mount -> fetch `/api/pdfs` -> nhận danh sách file PDF
2. Mỗi PDF: dùng `pdfjs-dist` API lấy metadata (title) để hiển thị tên trong sidebar
3. User click PDF trong sidebar -> set state file hiện tại
4. `<Document>` load PDF từ `/filename.pdf`
5. `onLoadSuccess` callback: lấy tổng số trang + gọi `pdf.getOutline()` lấy bookmarks
6. Outline data truyền xuống `pdf-toc.tsx`
7. User click mục TOC -> cập nhật state trang hiện tại
8. User nhập số trang trong input -> validate + cập nhật state

### State Management

State quản lý tại `page.tsx` (React useState):

- `currentFile: string | null` -- file PDF đang xem
- `currentPage: number` -- trang hiện tại (1-indexed)
- `totalPages: number` -- tổng số trang
- `outline: OutlineItem[]` -- outline data từ PDF
- `pdfList: string[]` -- danh sách file PDF từ API

## Packages

### Cần cài thêm

- `react-pdf` (kèm `pdfjs-dist` tự động)

### shadcn components cần thêm

- `sidebar`
- `input`
- `scroll-area`
- `separator`
- `tooltip`

## Dark/Light Mode

- Đã có `ThemeProvider` (next-themes) + phím tắt `d`
- Thêm nút toggle (sun/moon icon) ở footer sidebar
- UI components tự động theo theme nhờ shadcn CSS variables
- PDF content giữ nguyên (không invert màu)

## Edge Cases

- **PDF không có outline:** TOC hiển thị "Không có mục lục"
- **PDF không có metadata tiêu đề:** Fallback tên file (bỏ `.pdf`, thay `-` bằng khoảng trắng)
- **Nhập số trang không hợp lệ:** Giới hạn input trong khoảng 1 - totalPages
- **Thư mục rỗng (không có PDF):** Sidebar hiển thị thông báo trống
- **PDF đang load:** Loading spinner
- **File PDF đầu tiên:** Tự động chọn và hiển thị PDF đầu tiên trong danh sách
