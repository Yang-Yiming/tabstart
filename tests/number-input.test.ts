import { describe, expect, test } from 'bun:test'
import {
  clampNumber,
  commitNumberBlur,
  parseNumberChange,
  sanitizeStoredNumber,
} from '../src/components/settings/numberInput'

describe('clampNumber', () => {
  test('leaves values inside bounds untouched', () => {
    expect(clampNumber(15, { min: 10, max: 20 })).toBe(15)
    expect(clampNumber(0, { min: 0, max: 10 })).toBe(0)
  })

  test('clamps below min and above max', () => {
    expect(clampNumber(3, { min: 10, max: 20 })).toBe(10)
    expect(clampNumber(99, { min: 10, max: 20 })).toBe(20)
    expect(clampNumber(-5, { min: 0 })).toBe(0)
    expect(clampNumber(50, { max: 30 })).toBe(30)
  })

  test('normalizes negative zero', () => {
    expect(Object.is(clampNumber(-0), 0)).toBe(true)
  })
})

describe('sanitizeStoredNumber', () => {
  test('preserves valid finite numbers and numeric strings', () => {
    expect(sanitizeStoredNumber(42, 10)).toBe(42)
    expect(sanitizeStoredNumber('18.5', 10)).toBe(18.5)
    expect(sanitizeStoredNumber(0, 10)).toBe(0)
  })

  test('falls back safely when stored value is NaN, empty, or non-numeric', () => {
    expect(sanitizeStoredNumber(Number.NaN, 25)).toBe(25)
    expect(sanitizeStoredNumber(Number.POSITIVE_INFINITY, 25)).toBe(25)
    expect(sanitizeStoredNumber(undefined, 25)).toBe(25)
    expect(sanitizeStoredNumber(null, 25)).toBe(25)
    expect(sanitizeStoredNumber('', 25)).toBe(25)
    expect(sanitizeStoredNumber('abc', 25)).toBe(25)
    expect(sanitizeStoredNumber(true, 25)).toBe(25)
  })

  test('clamps stored and fallback values to bounds', () => {
    expect(sanitizeStoredNumber(200, 10, { min: 1, max: 60 })).toBe(60)
    expect(sanitizeStoredNumber(Number.NaN, 0, { min: 5, max: 60 })).toBe(5)
  })
})

describe('parseNumberChange', () => {
  test('returns null while empty or invalid so NaN is never written', () => {
    expect(parseNumberChange('')).toBeNull()
    expect(parseNumberChange('   ')).toBeNull()
    expect(parseNumberChange('-')).toBeNull()
    expect(parseNumberChange('abc')).toBeNull()
    expect(parseNumberChange('NaN')).toBeNull()
  })

  test('returns parsed numbers when finite and within bounds', () => {
    expect(parseNumberChange('25', { min: 1, max: 60 })).toBe(25)
    expect(parseNumberChange('0.5', { min: 0, max: 1 })).toBe(0.5)
    expect(parseNumberChange('0', { min: 0 })).toBe(0)
  })

  test('defers committing temporarily out-of-range drafts until blur', () => {
    expect(parseNumberChange('5', { min: 10, max: 60 })).toBeNull()
    expect(parseNumberChange('50', { min: 10, max: 60 })).toBe(50)
    expect(parseNumberChange('120', { min: 10, max: 60 })).toBeNull()
  })
})

describe('commitNumberBlur', () => {
  test('restores fallback when cleared or invalid', () => {
    expect(commitNumberBlur('', 25, { min: 1, max: 60 })).toBe(25)
    expect(commitNumberBlur('   ', 25, { min: 1, max: 60 })).toBe(25)
    expect(commitNumberBlur('abc', 25, { min: 1, max: 60 })).toBe(25)
  })

  test('clamps out-of-range numbers on blur', () => {
    expect(commitNumberBlur('5', 25, { min: 10, max: 60 })).toBe(10)
    expect(commitNumberBlur('999', 25, { min: 10, max: 60 })).toBe(60)
  })

  test('commits valid numbers including decimals and zero', () => {
    expect(commitNumberBlur('0', 25, { min: 0, max: 60 })).toBe(0)
    expect(commitNumberBlur('12.5', 25, { min: 0, max: 60 })).toBe(12.5)
  })
})
