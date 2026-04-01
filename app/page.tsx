"use client"

import dynamic from "next/dynamic"

const PdfReader = dynamic(
  () => import("@/components/pdf-reader").then((mod) => mod.PdfReader),
  { ssr: false }
)

export default function Page() {
  return <PdfReader />
}
