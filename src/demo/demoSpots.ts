import type { Spot } from '../game/spots'
import type { Bounds } from './demoProvider'

/**
 * デモ用の範囲。東京駅の周り（南北・東西とも約4km）。
 * 実際の出題地域ではなく、デモ表示で距離と得点がそれらしく出るように置いた仮の範囲。
 */
export const DEMO_BOUNDS: Bounds = {
  north: 35.7,
  south: 35.664,
  east: 139.79,
  west: 139.746,
}

/** デモ用の地点。範囲の中に機械的に並べたダミーで、実在の出題地点ではない */
export const DEMO_SPOTS: readonly Spot[] = Array.from({ length: 12 }, (_, index) => {
  const row = Math.floor(index / 4)
  const col = index % 4
  const latStep = (DEMO_BOUNDS.north - DEMO_BOUNDS.south) / 4
  const lngStep = (DEMO_BOUNDS.east - DEMO_BOUNDS.west) / 5
  return {
    id: `demo-${String(index + 1).padStart(2, '0')}`,
    regionId: 'demo',
    lat: Number((DEMO_BOUNDS.north - latStep * (row + 1) + (col % 2) * latStep * 0.3).toFixed(5)),
    lng: Number((DEMO_BOUNDS.west + lngStep * (col + 1) - (row % 2) * lngStep * 0.4).toFixed(5)),
    enabled: true,
  }
})
