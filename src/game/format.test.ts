import { describe, expect, it } from 'vitest'
import { formatDistance, formatScore } from './format'

describe('formatDistance', () => {
  it('1km 未満はメートルの整数で出す', () => {
    expect(formatDistance(0)).toBe('0 m')
    expect(formatDistance(349.6)).toBe('350 m')
    expect(formatDistance(999.4)).toBe('999 m')
  })

  it('1km 以上は km の小数1桁で出す', () => {
    expect(formatDistance(1_000)).toBe('1.0 km')
    expect(formatDistance(12_345)).toBe('12.3 km')
  })
})

describe('formatScore', () => {
  it('3桁ごとに区切る', () => {
    expect(formatScore(25_000)).toBe('25,000')
    expect(formatScore(0)).toBe('0')
  })
})
