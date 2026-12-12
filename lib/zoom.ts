export const ZOOM_STEP = 0.25
export const ZOOM_MIN = 0.5
export const ZOOM_MAX = 3
export const DEFAULT_SCALE = 1.75
const FIT_PADDING = 32

export function clampScale(s: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(s * 100) / 100))
}

/** Largest scale (≤ DEFAULT_SCALE) at which a page fits the container width */
export function fitWidthScale(
  containerWidth: number,
  pageWidth: number
): number {
  if (containerWidth <= 0 || pageWidth <= 0) return DEFAULT_SCALE
  const fit =
    Math.floor(((containerWidth - FIT_PADDING) / pageWidth) * 100) / 100
  return clampScale(Math.min(DEFAULT_SCALE, fit))
}
