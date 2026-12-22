export interface NumberBounds {
  min?: number
  max?: number
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value
}

/** Clamps a finite number into optional `[min, max]` bounds. */
export function clampNumber(value: number, bounds?: NumberBounds): number {
  const min = bounds?.min !== undefined && Number.isFinite(bounds.min) ? bounds.min : undefined
  const max = bounds?.max !== undefined && Number.isFinite(bounds.max) ? bounds.max : undefined

  let next = value
  if (min !== undefined && max !== undefined && min > max) {
    next = Math.min(Math.max(next, max), min)
  } else {
    if (min !== undefined && next < min) next = min
    if (max !== undefined && next > max) next = max
  }
  return normalizeZero(next)
}

/**
 * Resolves a stored setting value to a safe finite number for display in a
 * controlled `<input type="number">`, falling back when stored data is missing
 * or corrupted (e.g. `NaN`, `null`, non-numeric strings).
 */
export function sanitizeStoredNumber(
  value: unknown,
  fallback: number,
  bounds?: NumberBounds,
): number {
  const safeFallback = Number.isFinite(fallback) ? fallback : 0

  if (typeof value === 'number' && Number.isFinite(value)) {
    return clampNumber(value, bounds)
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed !== '') {
      const parsed = Number(trimmed)
      if (Number.isFinite(parsed)) {
        return clampNumber(parsed, bounds)
      }
    }
  }

  return clampNumber(safeFallback, bounds)
}

/**
 * Parses an in-progress `<input type="number">` draft value on `onChange`.
 * Returns `null` when the input is empty, non-finite, or temporarily outside
 * `[min, max]` so callers never persist `NaN` or interrupt multi-digit typing.
 */
export function parseNumberChange(raw: string, bounds?: NumberBounds): number | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null

  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return null

  const min = bounds?.min !== undefined && Number.isFinite(bounds.min) ? bounds.min : undefined
  const max = bounds?.max !== undefined && Number.isFinite(bounds.max) ? bounds.max : undefined
  if (min !== undefined && parsed < min) return null
  if (max !== undefined && parsed > max) return null

  return normalizeZero(parsed)
}

/**
 * Resolves the final committed number when a `<input type="number">` loses focus.
 * Empty or invalid drafts fall back to `fallback`, and out-of-range numbers are
 * clamped into `[min, max]`.
 */
export function commitNumberBlur(
  raw: string,
  fallback: number,
  bounds?: NumberBounds,
): number {
  const safeFallback = Number.isFinite(fallback) ? fallback : 0
  const trimmed = raw.trim()
  if (trimmed === '') return clampNumber(safeFallback, bounds)

  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return clampNumber(safeFallback, bounds)

  return clampNumber(parsed, bounds)
}
