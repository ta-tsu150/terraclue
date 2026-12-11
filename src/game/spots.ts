import type { LatLng } from './geo'

/**
 * 出題地点。手で選んだ緯度経度だけを持つ。
 * パノラマ ID や画像など、地図サービスから取得したものは保存しない（Phase 0 調査レポートの規約の整理による）。
 */
export interface Spot extends LatLng {
  id: string
  regionId: string
  /** パノラマを開いたときの向き（度）。省略時は 0 */
  heading?: number
  /** パノラマを開いたときの上下の角度（度）。省略時は 0 */
  pitch?: number
  enabled: boolean
}

/** 使える地点を、重複なしのランダムな順に並べ替える（Fisher–Yates）。random は 0 以上 1 未満を返す関数。 */
export function shuffleEnabledSpots(spots: readonly Spot[], random: () => number = Math.random): Spot[] {
  const queue = spots.filter((spot) => spot.enabled)
  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[queue[i], queue[j]] = [queue[j]!, queue[i]!]
  }
  return queue
}
