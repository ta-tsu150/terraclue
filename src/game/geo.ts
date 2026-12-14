export interface LatLng {
  lat: number
  lng: number
}

/** 出題地域の範囲（回答用の地図を最初に映す範囲） */
export interface Bounds {
  north: number
  south: number
  east: number
  west: number
}

const EARTH_RADIUS_METERS = 6_371_000

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/**
 * from から to を見たときの方位（度、北が 0 で時計回り、0 以上 360 未満）。
 * パノラマを開いたとき、出題した場所（駅や神社など）の方を向けるのに使う。
 */
export function initialBearingDegrees(from: LatLng, to: LatLng): number {
  const φ1 = toRadians(from.lat)
  const φ2 = toRadians(to.lat)
  const Δλ = toRadians(to.lng - from.lng)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  const degrees = (Math.atan2(y, x) * 180) / Math.PI
  return (degrees + 360) % 360
}

/**
 * 点が範囲（多角形の輪の集まり）の中にあるか。輪ごとに交差を数える偶奇判定なので、穴のある範囲でも使える。
 * 市区町村くらいの広さなら、緯度経度を平面とみなして十分。
 */
export function isInsideArea(point: LatLng, rings: readonly (readonly LatLng[])[]): boolean {
  let inside = false
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const a = ring[i]!
      const b = ring[j]!
      const crosses =
        a.lat > point.lat !== b.lat > point.lat &&
        point.lng < ((b.lng - a.lng) * (point.lat - a.lat)) / (b.lat - a.lat) + a.lng
      if (crosses) inside = !inside
    }
  }
  return inside
}

/** 輪の向き付きの面積（経度を x、緯度を y とみなす）。輪の向きが逆なら符号が逆になる */
export function signedRingArea(ring: readonly LatLng[]): number {
  let sum = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    sum += (ring[j]!.lng - ring[i]!.lng) * (ring[j]!.lat + ring[i]!.lat)
  }
  return sum / 2
}

/** 輪の集まりを囲む、いちばん小さい範囲 */
export function boundsOf(rings: readonly (readonly LatLng[])[]): Bounds {
  const points = rings.flat()
  if (points.length === 0) throw new Error('点のない範囲です')
  return {
    north: Math.max(...points.map((p) => p.lat)),
    south: Math.min(...points.map((p) => p.lat)),
    east: Math.max(...points.map((p) => p.lng)),
    west: Math.min(...points.map((p) => p.lng)),
  }
}

/** 範囲を四方に広げる。ratio は幅・高さに対する割合 */
export function padBounds(bounds: Bounds, ratio: number): Bounds {
  const dLat = (bounds.north - bounds.south) * ratio
  const dLng = (bounds.east - bounds.west) * ratio
  return { north: bounds.north + dLat, south: bounds.south - dLat, east: bounds.east + dLng, west: bounds.west - dLng }
}

/** 2点間の球面距離（メートル）。Haversine の式で求める。外部 API は使わない。 */
export function haversineDistanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const term =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2
  // 丸め誤差で 0〜1 の範囲をわずかに外れると NaN になるので抑える
  const h = Math.min(1, Math.max(0, term))
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}
