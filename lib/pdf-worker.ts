import { pdfjs } from "react-pdf"

// Self-hosted worker (bundled by Next) — version must match react-pdf's pdfjs-dist
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString()

export { pdfjs }
