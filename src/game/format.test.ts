import { describe, expect, it } from 'vitest'
import { buildShareText, formatDistance, formatScore } from './format'
import type { RoundResult } from './session'

function result(score: number, distanceMeters: number): RoundResult {
  return { spotId: 'x', answer: { lat: 0, lng: 0 }, guess: { lat: 0, lng: 0 }, distanceMeters, score }
}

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

describe('buildShareText', () => {
  it('合計・満点・ラウンドごとの得点と距離を並べる', () => {
    const text = buildShareText([result(5_000, 0), result(1_839, 1_000)], 2)
    expect(text).toBe(['TerraClue 6,839 / 10,000', 'R1 5,000点（0 m）', 'R2 1,839点（1.0 km）'].join('\n'))
  })

  it('地域を渡すと、題に地域名を入れる', () => {
    const text = buildShareText([result(5_000, 0)], 1, '三重県 川越町')
    expect(text.split('\n')[0]).toBe('TerraClue（三重県 川越町） 5,000 / 5,000')
  })

  it('座標を含めない', () => {
    const text = buildShareText([{ ...result(100, 50), answer: { lat: 35.123456, lng: 139.654321 } }], 1)
    expect(text).not.toContain('35.12')
    expect(text).not.toContain('139.65')
  })
})
