import { boundsOf, type Bounds } from '../game/geo'
import { randomSpotsInArea } from '../game/randomSpots'
import type { Spot } from '../game/spots'
import { YOKKAICHI_AREA } from './yokkaichiArea'

/**
 * 出題地域：三重県四日市市（2026-12-14 にユーザーが「ひとまず」で指定）。
 * 範囲は、市の境界（yokkaichiArea.ts、OpenStreetMap）を囲む矩形。
 * Google から得たパノラマの位置や ID は保存しない（規約の整理による）。
 */
export const YOKKAICHI_BOUNDS: Bounds = boundsOf(YOKKAICHI_AREA)

export const YOKKAICHI_NAME = '三重県四日市市'

/**
 * 採点の尺度（m）。市の端から端まで約25km あるので、東京駅のデモ（1km）より広くする。
 * 1km 外れて 3,583 点、3km で 1,839 点、10km で 178 点。
 */
export const YOKKAICHI_SCALE_METERS = 3_000

/**
 * 候補の点からパノラマを探す半径（m）。ランダムな点は田畑や山の中にも落ちるので、近くの道まで届くよう広めにする。
 * 開発用ページ spot-check.html で、見つかる割合を見て決める。
 */
export const YOKKAICHI_SEARCH_RADIUS_METERS = 400

/** 1ゲームで作る候補の数。見つからない候補は飛ばすので、5ラウンドより十分多くする */
export const YOKKAICHI_CANDIDATES = 40

/** 候補どうしを離す距離（m）。同じゲームで近い場所ばかり出ないように */
export const YOKKAICHI_MIN_SPACING_METERS = 1_500

/**
 * 出題地点は、ゲームのたびに市の中からランダムに作る（2026-12-14 にユーザーが決定）。
 * 候補の近く（YOKKAICHI_SEARCH_RADIUS_METERS 以内）に Google 公式の屋外パノラマがなければ、次の候補に進む。
 * 地点の一覧はコードに持たない（ゲーム中に作って、どこにも保存しない）。
 */
export function yokkaichiRandomSpots(random?: () => number): Spot[] {
  return randomSpotsInArea({
    area: YOKKAICHI_AREA,
    regionId: 'yokkaichi',
    count: YOKKAICHI_CANDIDATES,
    minSpacingMeters: YOKKAICHI_MIN_SPACING_METERS,
    random,
  })
}
