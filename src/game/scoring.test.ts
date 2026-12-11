import { describe, expect, it } from 'vitest'
import { calculateScore, MAX_ROUND_SCORE } from './scoring'

describe('calculateScore', () => {
  // 開発資料 4.4 の表（scaleMeters = 1,000）
  it.each([
    [0, 5_000],
    [50, 4_756],
    [100, 4_524],
    [500, 3_033],
    [1_000, 1_839],
    [3_000, 249],
    [5_000, 34],
  ])('%i m なら %i 点', (distance, score) => {
    expect(calculateScore(distance)).toBe(score)
  })

  it('満点は 5,000', () => {
    expect(calculateScore(0)).toBe(MAX_ROUND_SCORE)
  })

  it('尺度を2倍にすると、同じ距離でも点が高い', () => {
    expect(calculateScore(1_000, 2_000)).toBe(3_033)
  })

  it('十分遠ければ 0 点', () => {
    expect(calculateScore(100_000)).toBe(0)
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('距離 %s は受け付けない', (distance) => {
    expect(() => calculateScore(distance)).toThrow(RangeError)
  })

  it.each([0, -1, Number.NaN])('尺度 %s は受け付けない', (scale) => {
    expect(() => calculateScore(100, scale)).toThrow(RangeError)
  })
})
