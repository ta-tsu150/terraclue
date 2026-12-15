import { describe, expect, it } from 'vitest'
import { haversineDistanceMeters, isInsideArea } from '../game/geo'
import { DEFAULT_REGION_ID, findRegion, randomSpotsFor, REGIONS } from './regions'

describe('出題地域', () => {
  it('桑名市・朝日町・川越町・四日市市の4つで、最初は川越町', () => {
    expect(REGIONS.map((r) => r.name)).toEqual(['桑名市', '朝日町', '川越町', '四日市市'])
    expect(findRegion(DEFAULT_REGION_ID).name).toBe('川越町')
    expect(new Set(REGIONS.map((r) => r.id)).size).toBe(REGIONS.length)
  })

  it('ない地域を探すとエラーにする', () => {
    expect(() => findRegion('nowhere')).toThrow('nowhere')
  })

  it('テーマの色はどれも違う', () => {
    expect(new Set(REGIONS.map((r) => r.theme.light)).size).toBe(REGIONS.length)
    expect(new Set(REGIONS.map((r) => r.theme.dark)).size).toBe(REGIONS.length)
  })

  describe.each(REGIONS.map((r) => [r.name, r] as const))('%s', (_name, target) => {
    it('境界は範囲（bounds）の中に収まり、範囲は数km〜数十kmの大きさ', () => {
      for (const point of target.area.flat()) {
        expect(point.lat).toBeGreaterThanOrEqual(target.bounds.south)
        expect(point.lat).toBeLessThanOrEqual(target.bounds.north)
        expect(point.lng).toBeGreaterThanOrEqual(target.bounds.west)
        expect(point.lng).toBeLessThanOrEqual(target.bounds.east)
      }
      const height = haversineDistanceMeters(
        { lat: target.bounds.south, lng: target.bounds.west },
        { lat: target.bounds.north, lng: target.bounds.west },
      )
      expect(height).toBeGreaterThan(1_000)
      expect(height).toBeLessThan(40_000)
    })

    it('地図に映す範囲は、境界の矩形の中にある', () => {
      expect(target.mapBounds.south).toBeGreaterThanOrEqual(target.bounds.south)
      expect(target.mapBounds.north).toBeLessThanOrEqual(target.bounds.north)
      expect(target.mapBounds.west).toBeGreaterThanOrEqual(target.bounds.west)
      expect(target.mapBounds.east).toBeLessThanOrEqual(target.bounds.east)
      expect(target.mapBounds.south).toBeLessThan(target.mapBounds.north)
      expect(target.mapBounds.west).toBeLessThan(target.mapBounds.east)
    })

    it('ランダムな候補は、決めた数だけ地域の中に、決めた距離以上離れてできる', () => {
      for (let run = 0; run < 5; run += 1) {
        const spots = randomSpotsFor(target)
        expect(spots).toHaveLength(target.candidates)
        for (const [i, a] of spots.entries()) {
          expect(a.regionId).toBe(target.id)
          expect(isInsideArea(a, target.area)).toBe(true)
          for (const b of spots.slice(i + 1)) {
            expect(haversineDistanceMeters(a, b)).toBeGreaterThanOrEqual(target.minSpacingMeters)
          }
        }
      }
    })

    it('ゲームのたびに違う候補になる', () => {
      expect(randomSpotsFor(target)).not.toEqual(randomSpotsFor(target))
    })
  })
})
