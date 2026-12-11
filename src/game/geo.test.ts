import { describe, expect, it } from 'vitest'
import { haversineDistanceMeters } from './geo'

// 半径 6,371km の球で、経線に沿った1度の長さ
const ONE_DEGREE_METERS = (Math.PI * 6_371_000) / 180

describe('haversineDistanceMeters', () => {
  it('同じ地点なら 0', () => {
    expect(haversineDistanceMeters({ lat: 35, lng: 136 }, { lat: 35, lng: 136 })).toBe(0)
  })

  it('経線に沿って1度離れると約 111.2km', () => {
    expect(haversineDistanceMeters({ lat: 10, lng: 20 }, { lat: 11, lng: 20 })).toBeCloseTo(ONE_DEGREE_METERS, 3)
  })

  it('赤道に沿って1度離れても約 111.2km', () => {
    expect(haversineDistanceMeters({ lat: 0, lng: 20 }, { lat: 0, lng: 21 })).toBeCloseTo(ONE_DEGREE_METERS, 3)
  })

  it('緯度が高いほど、経度1度の距離は短い（北緯60度でほぼ半分）', () => {
    const distance = haversineDistanceMeters({ lat: 60, lng: 0 }, { lat: 60, lng: 1 })
    expect(distance / ONE_DEGREE_METERS).toBeCloseTo(0.5, 3)
  })

  it('向きを入れ替えても同じ距離', () => {
    const a = { lat: 35.6812, lng: 139.7671 }
    const b = { lat: 34.7025, lng: 135.4959 }
    expect(haversineDistanceMeters(a, b)).toBeCloseTo(haversineDistanceMeters(b, a), 6)
  })

  it('地球の反対側でも NaN にならない', () => {
    const distance = haversineDistanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })
    expect(distance).toBeCloseTo(ONE_DEGREE_METERS * 180, 0)
  })
})
