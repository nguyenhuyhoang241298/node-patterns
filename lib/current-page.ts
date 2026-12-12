/**
 * Returns the 1-based page whose top is at or above `y`.
 * `pageTops` must be sorted ascending (one entry per page).
 */
export function findPageAtOffset(pageTops: number[], y: number): number {
  let lo = 0
  let hi = pageTops.length - 1
  let found = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (pageTops[mid] <= y) {
      found = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return found + 1
}
