export interface OutlineItem {
  title: string
  dest: string | unknown[] | null
  items: OutlineItem[]
}

export interface PdfInfo {
  key: string
  title: string
  size: number
  uploadedAt: string
}
