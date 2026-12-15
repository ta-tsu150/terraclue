/** 距離を画面向けに整える。1km 未満はメートル、それ以上は km（小数1桁） */
export function formatDistance(meters: number): string {
  if (meters < 1_000) return `${Math.round(meters)} m`
  return `${(meters / 1_000).toFixed(1)} km`
}

/** 得点を3桁区切りにする */
export function formatScore(score: number): string {
  return score.toLocaleString('ja-JP')
}
