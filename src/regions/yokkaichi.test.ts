import { describe, expect, it } from 'vitest'
import { haversineDistanceMeters, isInsideArea } from '../game/geo'
import { YOKKAICHI_BOUNDS, YOKKAICHI_CANDIDATES, YOKKAICHI_MIN_SPACING_METERS, yokkaichiRandomSpots } from './yokkaichi'
import { YOKKAICHI_AREA } from './yokkaichiArea'

describe('四日市市のデータ', () => {
  it('境界は範囲（bounds）の中に収まっている', () => {
    for (const point of YOKKAICHI_AREA.flat()) {
      expect(point.lat).toBeGreaterThanOrEqual(YOKKAICHI_BOUNDS.south)
      expect(point.lat).toBeLessThanOrEqual(YOKKAICHI_BOUNDS.north)
      expect(point.lng).toBeGreaterThanOrEqual(YOKKAICHI_BOUNDS.west)
      expect(point.lng).toBeLessThanOrEqual(YOKKAICHI_BOUNDS.east)
    }
  })

  it('ランダムな候補は、決めた数だけ市の中に、決めた距離以上離れてできる', () => {
    for (let run = 0; run < 5; run += 1) {
      const spots = yokkaichiRandomSpots()
      expect(spots).toHaveLength(YOKKAICHI_CANDIDATES)
      for (const [i, a] of spots.entries()) {
        expect(isInsideArea(a, YOKKAICHI_AREA)).toBe(true)
        for (const b of spots.slice(i + 1)) {
          expect(haversineDistanceMeters(a, b)).toBeGreaterThanOrEqual(YOKKAICHI_MIN_SPACING_METERS)
        }
      }
    }
  })

  it('ゲームのたびに違う候補になる', () => {
    expect(yokkaichiRandomSpots()).not.toEqual(yokkaichiRandomSpots())
  })
})
