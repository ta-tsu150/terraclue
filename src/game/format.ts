import { MAX_ROUND_SCORE } from './scoring'
import type { RoundResult } from './session'

/** 距離を画面向けに整える。1km 未満はメートル、それ以上は km（小数1桁） */
export function formatDistance(meters: number): string {
  if (meters < 1_000) return `${Math.round(meters)} m`
  return `${(meters / 1_000).toFixed(1)} km`
}

/** 得点を3桁区切りにする */
export function formatScore(score: number): string {
  return score.toLocaleString('ja-JP')
}

/**
 * 友人に送るための結果のテキスト。正解の座標は入れない（まだ遊んでいない人への答えになるため）。
 */
export function buildShareText(results: readonly RoundResult[], rounds: number, region?: string): string {
  const total = results.reduce((sum, result) => sum + result.score, 0)
  const lines = results.map(
    (result, index) => `R${index + 1} ${formatScore(result.score)}点（${formatDistance(result.distanceMeters)}）`,
  )
  const title = region ? `TerraClue（${region}）` : 'TerraClue'
  return [`${title} ${formatScore(total)} / ${formatScore(MAX_ROUND_SCORE * rounds)}`, ...lines].join('\n')
}
