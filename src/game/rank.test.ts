import { describe, expect, it } from 'vitest'
import { rankFor } from './rank'

describe('rankFor', () => {
  it('満点に対する割合で称号が決まる', () => {
    expect(rankFor(25_000, 25_000).title).toBe('歩く地図')
    expect(rankFor(23_000, 25_000).title).toBe('歩く地図')
    expect(rankFor(22_999, 25_000).title).toBe('地元の達人')
    expect(rankFor(12_000, 25_000).title).toBe('なかなかの土地勘')
    expect(rankFor(6_000, 25_000).title).toBe('迷子の旅人')
    expect(rankFor(0, 25_000).title).toBe('はじめての街')
  })

  it('ラウンド数が違っても割合で決まる', () => {
    expect(rankFor(4_800, 5_000).title).toBe('歩く地図')
  })

  it('満点が 0 でも落ちない', () => {
    expect(rankFor(0, 0).title).toBe('はじめての街')
  })
})
