import { describe, expect, test } from 'bun:test'
import { normalizeBookmarkUrl } from '../src/plugins/bookmarks/url'

describe('normalizeBookmarkUrl', () => {
  test('prepends https:// to bare domains and preserves paths, queries, and hashes', () => {
    expect(normalizeBookmarkUrl('github.com')).toEqual({
      ok: true,
      url: 'https://github.com/',
    })
    expect(normalizeBookmarkUrl('  docs.example.com/guide?v=2#intro  ')).toEqual({
      ok: true,
      url: 'https://docs.example.com/guide?v=2#intro',
    })
    expect(normalizeBookmarkUrl('github.com/org/repo:v2')).toEqual({
      ok: true,
      url: 'https://github.com/org/repo:v2',
    })
  })

  test('accepts explicit http:// and https:// URLs', () => {
    expect(normalizeBookmarkUrl('https://news.ycombinator.com')).toEqual({
      ok: true,
      url: 'https://news.ycombinator.com/',
    })
    expect(normalizeBookmarkUrl('HTTP://intranet/wiki')).toEqual({
      ok: true,
      url: 'http://intranet/wiki',
    })
  })

  test('handles bare localhost and host:port targets', () => {
    expect(normalizeBookmarkUrl('localhost')).toEqual({
      ok: true,
      url: 'https://localhost/',
    })
    expect(normalizeBookmarkUrl('localhost:3000')).toEqual({
      ok: true,
      url: 'https://localhost:3000/',
    })
    expect(normalizeBookmarkUrl('127.0.0.1:8080/api')).toEqual({
      ok: true,
      url: 'https://127.0.0.1:8080/api',
    })
    expect(normalizeBookmarkUrl('app.example.com:8443/dashboard')).toEqual({
      ok: true,
      url: 'https://app.example.com:8443/dashboard',
    })
    expect(normalizeBookmarkUrl('[::1]:3000')).toEqual({
      ok: true,
      url: 'https://[::1]:3000/',
    })
  })

  test('rejects dangerous and non-http(s) protocols', () => {
    for (const unsafe of [
      'javascript:alert(1)',
      'JAVASCRIPT:void(0)',
      'javascript:123',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://files.example.com',
      'mailto:user@example.com',
      'chrome://settings',
      'blob:https://example.com/1234',
    ]) {
      const result = normalizeBookmarkUrl(unsafe)
      expect(result.ok).toBe(false)
    }
  })

  test('rejects empty, relative, whitespace, control-char, and malformed inputs', () => {
    for (const invalid of [
      '',
      '   ',
      '/relative/path',
      '//example.com',
      'not a url',
      'justaword',
      'https://',
      'http:example.com',
      'java\tscript:alert(1)',
      'https://example.com/\u0000bad',
    ]) {
      const result = normalizeBookmarkUrl(invalid)
      expect(result.ok).toBe(false)
    }
  })
})
