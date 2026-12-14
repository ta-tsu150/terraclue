import { describe, expect, it } from 'vitest'
import { boundsOf, haversineDistanceMeters, initialBearingDegrees, isInsideArea, padBounds, signedRingArea } from './geo'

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

describe('initialBearingDegrees', () => {
  const origin = { lat: 35, lng: 136 }

  it('北・東・南・西を 0・90・180・270 度で返す', () => {
    expect(initialBearingDegrees(origin, { lat: 35.01, lng: 136 })).toBeCloseTo(0, 5)
    expect(initialBearingDegrees(origin, { lat: 35, lng: 136.01 })).toBeCloseTo(90, 1)
    expect(initialBearingDegrees(origin, { lat: 34.99, lng: 136 })).toBeCloseTo(180, 5)
    expect(initialBearingDegrees(origin, { lat: 35, lng: 135.99 })).toBeCloseTo(270, 1)
  })

  it('いつも 0 以上 360 未満', () => {
    const bearing = initialBearingDegrees(origin, { lat: 35.01, lng: 135.99 })
    expect(bearing).toBeGreaterThan(300)
    expect(bearing).toBeLessThan(360)
  })
})

describe('isInsideArea', () => {
  // 1度四方の正方形に、0.2度四方の穴
  const outer = [
    { lat: 35, lng: 136 },
    { lat: 35, lng: 137 },
    { lat: 36, lng: 137 },
    { lat: 36, lng: 136 },
  ]
  const hole = [
    { lat: 35.4, lng: 136.4 },
    { lat: 35.6, lng: 136.4 },
    { lat: 35.6, lng: 136.6 },
    { lat: 35.4, lng: 136.6 },
  ]

  it('中と外を見分ける', () => {
    expect(isInsideArea({ lat: 35.2, lng: 136.2 }, [outer])).toBe(true)
    expect(isInsideArea({ lat: 36.2, lng: 136.2 }, [outer])).toBe(false)
    expect(isInsideArea({ lat: 35.2, lng: 135.9 }, [outer])).toBe(false)
  })

  it('穴の中は外として扱う', () => {
    expect(isInsideArea({ lat: 35.5, lng: 136.5 }, [outer, hole])).toBe(false)
    expect(isInsideArea({ lat: 35.2, lng: 136.2 }, [outer, hole])).toBe(true)
  })

  it('輪の向きは問わない', () => {
    expect(isInsideArea({ lat: 35.2, lng: 136.2 }, [[...outer].reverse()])).toBe(true)
  })
})

describe('signedRingArea', () => {
  it('向きで符号が変わる', () => {
    const ring = [
      { lat: 0, lng: 0 },
      { lat: 0, lng: 1 },
      { lat: 1, lng: 1 },
      { lat: 1, lng: 0 },
    ]
    expect(Math.abs(signedRingArea(ring))).toBeCloseTo(1)
    expect(signedRingArea(ring)).toBeCloseTo(-signedRingArea([...ring].reverse()))
  })
})

describe('padBounds', () => {
  it('幅と高さの割合だけ四方に広げる', () => {
    expect(padBounds({ north: 36, south: 35, east: 138, west: 136 }, 0.5)).toEqual({
      north: 36.5,
      south: 34.5,
      east: 139,
      west: 135,
    })
  })
})

describe('boundsOf', () => {
  it('すべての点を囲む範囲を返す', () => {
    expect(
      boundsOf([
        [
          { lat: 35, lng: 136.5 },
          { lat: 35.2, lng: 136 },
        ],
        [{ lat: 34.9, lng: 136.8 }],
      ]),
    ).toEqual({ north: 35.2, south: 34.9, east: 136.8, west: 136 })
  })
})
