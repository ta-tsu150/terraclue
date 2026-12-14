import { describe, expect, it } from 'vitest'
import { haversineDistanceMeters, isInsideArea } from './geo'
import { randomSpotsInArea } from './randomSpots'

// 0.2度四方の正方形の左下半分（三角形）
const area = [
  [
    { lat: 35, lng: 136 },
    { lat: 35, lng: 136.2 },
    { lat: 35.2, lng: 136 },
  ],
]

/** 決まった順に値を返す乱数（線形合同法） */
function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648
    return state / 2_147_483_648
  }
}

describe('randomSpotsInArea', () => {
  it('地域の中に、決めた数の候補を作る', () => {
    const spots = randomSpotsInArea({ area, regionId: 'r', count: 20, minSpacingMeters: 500, random: seeded(1) })
    expect(spots).toHaveLength(20)
    for (const spot of spots) expect(isInsideArea(spot, area)).toBe(true)
  })

  it('候補どうしは決めた距離以上離れている', () => {
    const spots = randomSpotsInArea({ area, regionId: 'r', count: 20, minSpacingMeters: 1_500, random: seeded(2) })
    for (const [i, a] of spots.entries()) {
      for (const b of spots.slice(i + 1)) expect(haversineDistanceMeters(a, b)).toBeGreaterThanOrEqual(1_500)
    }
  })

  it('ID は重ならず、向きは 0 以上 360 未満', () => {
    const spots = randomSpotsInArea({ area, regionId: 'r', count: 10, minSpacingMeters: 100, random: seeded(3) })
    expect(new Set(spots.map((spot) => spot.id)).size).toBe(10)
    for (const spot of spots) {
      expect(spot.heading).toBeGreaterThanOrEqual(0)
      expect(spot.heading).toBeLessThan(360)
      expect(spot.enabled).toBe(true)
    }
  })

  it('離す距離が大きすぎて置ききれないときは、置けた分だけ返す（止まらない）', () => {
    const spots = randomSpotsInArea({ area, regionId: 'r', count: 50, minSpacingMeters: 20_000, random: seeded(4) })
    expect(spots.length).toBeGreaterThan(0)
    expect(spots.length).toBeLessThan(50)
  })

  it('乱数が同じなら、同じ候補になる', () => {
    const a = randomSpotsInArea({ area, regionId: 'r', count: 5, minSpacingMeters: 100, random: seeded(5) })
    const b = randomSpotsInArea({ area, regionId: 'r', count: 5, minSpacingMeters: 100, random: seeded(5) })
    expect(a).toEqual(b)
  })
})
