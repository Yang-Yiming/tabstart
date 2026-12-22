export type BookmarkUrlResult =
  | { ok: true; url: string }
  | { ok: false; error: string }

const EXPLICIT_SCHEME_RE = /^[a-zA-Z][a-zA-Z\d+\-.]*:/
const BARE_HOST_PORT_RE = /^(localhost|\[[^\]]+\]|[^/:?#\s]+\.[^/:?#\s]+):\d+(?:[/?#]|$)/i

function hasWhitespaceOrControl(value: string): boolean {
  if (/\s/.test(value)) return true
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 0x20 || code === 0x7f) return true
  }
  return false
}

/**
 * Normalize and validate a bookmark URL.
 * - Bare domains and `host:port` values default to `https://`.
 * - Non-`http:`/`https:` schemes (e.g. `javascript:`, `data:`, `file:`) are rejected.
 */
export function normalizeBookmarkUrl(raw: string): BookmarkUrlResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: false, error: 'Please enter a URL.' }
  }
  if (hasWhitespaceOrControl(trimmed)) {
    return { ok: false, error: 'URL cannot contain spaces or control characters.' }
  }

  let candidate: string
  let hadExplicitScheme = false

  if (/^https?:\/\//i.test(trimmed)) {
    candidate = trimmed
    hadExplicitScheme = true
  } else if (BARE_HOST_PORT_RE.test(trimmed)) {
    candidate = `https://${trimmed}`
  } else if (EXPLICIT_SCHEME_RE.test(trimmed)) {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' }
  } else if (trimmed.startsWith('/')) {
    return { ok: false, error: 'Please enter a full domain or http(s) URL.' }
  } else {
    candidate = `https://${trimmed}`
  }

  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    return { ok: false, error: 'Please enter a valid URL.' }
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' }
  }

  if (!parsed.hostname) {
    return { ok: false, error: 'Please enter a valid URL.' }
  }

  if (
    !hadExplicitScheme &&
    parsed.hostname !== 'localhost' &&
    !parsed.hostname.includes('.') &&
    !parsed.hostname.startsWith('[')
  ) {
    return { ok: false, error: 'Please enter a valid domain or http(s) URL.' }
  }

  return { ok: true, url: parsed.href }
}
