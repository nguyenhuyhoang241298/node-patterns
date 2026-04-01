"use client"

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
