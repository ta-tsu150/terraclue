import { boundsOf, type Bounds, type LatLng } from '../game/geo'
import { randomSpotsInArea } from '../game/randomSpots'
import type { Spot } from '../game/spots'
import { ASAHI_AREA } from './asahiArea'
import { KAWAGOE_AREA, KAWAGOE_LAND } from './kawagoeArea'
import { KUWANA_AREA } from './kuwanaArea'
import { YOKKAICHI_AREA } from './yokkaichiArea'

/**
 * 出題地域。ゲームのたびに、地域の境界の中からランダムに出題する（2026-12-14 にユーザーが決定）。
 * 候補の近く（searchRadiusMeters 以内）に Google 公式の屋外パノラマがなければ、次の候補に進む。
 * 地点の一覧はコードに持たず、Google から得たパノラマの位置や ID も保存しない。
 */
export interface Region {
  id: string
  prefecture: string
  name: string
  /** 境界（OpenStreetMap）。範囲の外のグレー、回答の判定、ランダムな候補に使う */
  area: readonly (readonly LatLng[])[]
  /** 境界を囲む矩形 */
  bounds: Bounds
  /**
   * 回答用の地図が、ラウンドの始めに映す範囲。ふつうは bounds と同じ。
   * 境界の大半が海の地域（川越町）は、陸の部分だけを映す（海の上の町域は、地図を動かせば見える）。
   */
  mapBounds: Bounds
  /** 陸（境界が海の上を含む地域だけ）。結果カードに形を描くとき、境界と陸の重なりだけを描く */
  land?: readonly (readonly LatLng[])[]
  /**
   * 採点の尺度（m）。地域が狭いほど小さくする。目安は「陸の面積の平方根 × 0.2」。
   * 尺度の分だけ外れると 1,839 点、尺度の3倍で 249 点。
   */
  scaleMeters: number
  /** 候補の点からパノラマを探す半径（m）。開発用ページ spot-check.html で、見つかる割合を見て決める */
  searchRadiusMeters: number
  /** 1ゲームで作る候補の数。見つからない候補（海・山・田畑）は飛ばすので、5ラウンドより十分多くする */
  candidates: number
  /** 候補どうしを離す距離（m）。同じゲームで近い場所ばかり出ないように */
  minSpacingMeters: number
  /**
   * テーマの色。地域を選ぶと、ボタンや地図の縁取りなどがこの色になる。
   * light は明るい画面（白い文字を載せる）、dark は暗い画面（暗い文字を載せる）用。
   */
  theme: { light: string; dark: string }
}

function region(definition: Omit<Region, 'bounds' | 'mapBounds'> & { mapBounds?: Bounds }): Region {
  const bounds = boundsOf(definition.area)
  return { ...definition, bounds, mapBounds: definition.mapBounds ?? bounds }
}

/** 地図の上での並び（北から南）。ホームの選択欄もこの順 */
export const REGIONS: readonly Region[] = [
  region({
    id: 'kuwana',
    prefecture: '三重県',
    name: '桑名市',
    area: KUWANA_AREA,
    // 陸 約137km²、南北に約21km
    scaleMeters: 2_500,
    searchRadiusMeters: 400,
    candidates: 40,
    minSpacingMeters: 1_200,
    // 桑の実（マルベリー）の紫
    theme: { light: '#8e3f8f', dark: '#d78ad8' },
  }),
  region({
    id: 'asahi',
    prefecture: '三重県',
    name: '朝日町',
    area: ASAHI_AREA,
    // 約6km²、東西に約4km
    scaleMeters: 500,
    searchRadiusMeters: 250,
    candidates: 40,
    minSpacingMeters: 250,
    // 朝日の金色
    theme: { light: '#b36a00', dark: '#ffb43c' },
  }),
  region({
    id: 'kawagoe',
    prefecture: '三重県',
    name: '川越町',
    area: KAWAGOE_AREA,
    land: KAWAGOE_LAND,
    // 陸 約9km²。境界は伊勢湾の上も含む（境界の面積は約26km²）ので、見つかる候補は3〜4割。
    // そのぶん候補を多めにする（2026-12-15 の spot-check：半径250m で 28%、400m で 30〜40%。60候補で18か所前後）
    scaleMeters: 600,
    searchRadiusMeters: 400,
    candidates: 60,
    minSpacingMeters: 300,
    // 陸の部分。境界のうち海でない頂点と、OpenStreetMap の海岸線（natural=coastline）の町域内の点を囲む矩形（2026-12-15）
    mapBounds: { south: 34.998, north: 35.0389, west: 136.6544, east: 136.7 },
    // 川と伊勢湾の青
    theme: { light: '#1f74b0', dark: '#55b4f2' },
  }),
  region({
    id: 'yokkaichi',
    prefecture: '三重県',
    name: '四日市市',
    area: YOKKAICHI_AREA,
    // 陸 約206km²、端から端まで約25km
    scaleMeters: 3_000,
    searchRadiusMeters: 400,
    candidates: 40,
    minSpacingMeters: 1_500,
    // コンビナートの夕焼けの橙（これまでのテーマの色）
    theme: { light: '#e0562a', dark: '#ff7342' },
  }),
]

/** ホームで最初に選ばれている地域（2026-12-15 にユーザーが指定） */
export const DEFAULT_REGION_ID = 'kawagoe'

/** 境界データの出典（ホームに出す） */
export const BOUNDARY_CREDIT = '市町の境界：© OpenStreetMap contributors'

export function findRegion(id: string): Region {
  const found = REGIONS.find((r) => r.id === id)
  if (!found) throw new Error(`出題地域がありません: ${id}`)
  return found
}

/** ゲームのたびに、地域の中からランダムな候補を作る */
export function randomSpotsFor(target: Region, random?: () => number): Spot[] {
  return randomSpotsInArea({
    area: target.area,
    regionId: target.id,
    count: target.candidates,
    minSpacingMeters: target.minSpacingMeters,
    random,
  })
}
