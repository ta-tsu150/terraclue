export const MAX_ROUND_SCORE = 5_000

/**
 * 1ラウンドの得点。距離に対して指数関数的に減る独自の採点式（開発資料 4.4 のたたき台）。
 * scaleMeters は地域の広さに合わせて調整する。1km なら、1km 外れて 1,839 点。
 */
export function calculateScore(distanceMeters: number, scaleMeters = 1_000): number {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
    throw new RangeError(`距離が不正です: ${distanceMeters}`)
  }
  if (!Number.isFinite(scaleMeters) || scaleMeters <= 0) {
    throw new RangeError(`採点の尺度が不正です: ${scaleMeters}`)
  }
  return Math.round(MAX_ROUND_SCORE * Math.exp(-distanceMeters / scaleMeters))
}
