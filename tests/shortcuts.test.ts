import { describe, expect, test } from 'bun:test'
import {
  DEFAULT_SEARCH_SETTINGS,
  isSearchFocusShortcut,
  isValidEngineShortcut,
  normalizeSearchSettings,
  shortcutMatches,
  type SearchEngineShortcut,
} from '../src/config/preferences'

function keyEvent(
  key: string,
  mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean }> = {},
) {
  return {
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...mods,
  }
}

describe('isValidEngineShortcut', () => {
  test('accepts shortcuts with primary mod, alt, or Shift + named keys', () => {
    expect(isValidEngineShortcut({ key: '1', mod: true, alt: false, shift: false })).toBe(true)
    expect(isValidEngineShortcut({ key: 'g', mod: true, alt: false, shift: true })).toBe(true)
    expect(isValidEngineShortcut({ key: 'g', mod: false, alt: true, shift: false })).toBe(true)
    expect(isValidEngineShortcut({ key: 'g', mod: false, alt: true, shift: true })).toBe(true)
    expect(isValidEngineShortcut({ key: 'F1', mod: false, alt: false, shift: true })).toBe(true)
    expect(isValidEngineShortcut({ key: 'ArrowRight', mod: false, alt: false, shift: true })).toBe(true)
  })

  test('rejects bare keys, bare Shift+<char>, modifier-only keys, and empty keys', () => {
    expect(isValidEngineShortcut({ key: 'g', mod: false, alt: false, shift: false })).toBe(false)
    expect(isValidEngineShortcut({ key: 'g', mod: false, alt: false, shift: true })).toBe(false)
    expect(isValidEngineShortcut({ key: 'G', mod: false, alt: false, shift: true })).toBe(false)
    expect(isValidEngineShortcut({ key: '!', mod: false, alt: false, shift: true })).toBe(false)
    expect(isValidEngineShortcut({ key: ' ', mod: false, alt: false, shift: true })).toBe(false)
    expect(isValidEngineShortcut({ key: 'Shift', mod: false, alt: false, shift: true })).toBe(false)
    expect(isValidEngineShortcut({ key: 'Meta', mod: true, alt: false, shift: false })).toBe(false)
    expect(isValidEngineShortcut({ key: '', mod: true, alt: false, shift: false })).toBe(false)
    expect(isValidEngineShortcut(null)).toBe(false)
    expect(isValidEngineShortcut(undefined)).toBe(false)
  })
})

describe('isSearchFocusShortcut', () => {
  test('matches Cmd/Ctrl+K case-insensitively (including CapsLock)', () => {
    expect(isSearchFocusShortcut(keyEvent('k', { metaKey: true }))).toBe(true)
    expect(isSearchFocusShortcut(keyEvent('K', { metaKey: true }))).toBe(true)
    expect(isSearchFocusShortcut(keyEvent('k', { ctrlKey: true }))).toBe(true)
    expect(isSearchFocusShortcut(keyEvent('K', { ctrlKey: true }))).toBe(true)
  })

  test('ignores extra modifiers or non-K keys', () => {
    expect(isSearchFocusShortcut(keyEvent('k'))).toBe(false)
    expect(isSearchFocusShortcut(keyEvent('k', { metaKey: true, shiftKey: true }))).toBe(false)
    expect(isSearchFocusShortcut(keyEvent('k', { ctrlKey: true, altKey: true }))).toBe(false)
    expect(isSearchFocusShortcut(keyEvent('j', { metaKey: true }))).toBe(false)
  })
})

describe('normalizeSearchSettings & shortcutMatches', () => {
  test('drops invalid bare Shift+<char> shortcuts during normalization', () => {
    const normalized = normalizeSearchSettings({
      engines: DEFAULT_SEARCH_SETTINGS.engines,
      shortcuts: {
        google: [
          { key: 'G', mod: false, alt: false, shift: true },
          { key: 'G', mod: true, alt: false, shift: true },
        ],
        bing: [{ key: '!', mod: false, alt: false, shift: true }],
      },
    })

    expect(normalized.shortcuts.google).toEqual([
      { key: 'g', mod: true, alt: false, shift: true },
    ])
    expect(normalized.shortcuts.bing).toEqual([])
  })

  test('shortcutMatches rejects bare Shift+<char> even when passed directly', () => {
    const bareShift: SearchEngineShortcut = { key: 'g', mod: false, alt: false, shift: true }
    expect(shortcutMatches(keyEvent('G', { shiftKey: true }), bareShift)).toBe(false)

    const modShift: SearchEngineShortcut = { key: 'g', mod: true, alt: false, shift: true }
    expect(shortcutMatches(keyEvent('G', { metaKey: true, shiftKey: true }), modShift)).toBe(true)
    expect(shortcutMatches(keyEvent('g', { ctrlKey: true, shiftKey: true }), modShift)).toBe(true)
    expect(shortcutMatches(keyEvent('g', { metaKey: true }), modShift)).toBe(false)
  })
})
