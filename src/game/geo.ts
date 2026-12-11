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
