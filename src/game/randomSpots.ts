import { boundsOf, haversineDistanceMeters, isInsideArea, type LatLng } from './geo'
import type { Spot } from './spots'

export interface RandomSpotOptions {
  /** 出題地域の形。この中から選ぶ */
  area: readonly (readonly LatLng[])[]
  regionId: string
  /** 作る候補の数。パノラマが見つからない候補は飛ばされるので、ラウンド数より多めにする */
  count: number
  /** 候補どうしをこれ以上離す（m）。同じゲームで近い場所ばかり出ないように */
  minSpacingMeters: number
  /** 0 以上 1 未満を返す乱数。テストで固定するのに使う */
  random?: () => number
}

/**
 * 出題地域の中に、ランダムな候補地点を作る。
 *
 * 範囲を囲む四角形の中で点を選び、地域の外なら選び直す（面積に対して均等になる）。
 * 実際に出題するのは、この点の近くで見つかったパノラマの位置（GoogleMapProvider が探す）。
 * 候補はゲームのたびに作り、どこにも保存しない。
 * 向きもランダムにする（決まった方を向くと、道の向きが手がかりになりすぎるため）。
 */
export function randomSpotsInArea(options: RandomSpotOptions): Spot[] {
  const { area, regionId, count, minSpacingMeters } = options
  const random = options.random ?? Math.random
  const bounds = boundsOf(area)
  const spots: Spot[] = []
  const maxTries = count * 200
  for (let tries = 0; tries < maxTries && spots.length < count; tries += 1) {
    // 先に丸めてから確かめる（丸めた後で、境界の外や間隔の不足にならないように）
    const point = {
      lat: Number((bounds.south + (bounds.north - bounds.south) * random()).toFixed(6)),
      lng: Number((bounds.west + (bounds.east - bounds.west) * random()).toFixed(6)),
    }
    if (!isInsideArea(point, area)) continue
    if (spots.some((spot) => haversineDistanceMeters(spot, point) < minSpacingMeters)) continue
    spots.push({
      id: `${regionId}-random-${spots.length + 1}`,
      regionId,
      lat: point.lat,
      lng: point.lng,
      heading: Math.floor(random() * 360),
      enabled: true,
    })
  }
  return spots
}
