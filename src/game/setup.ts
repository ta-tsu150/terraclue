import type { Bounds, LatLng } from './geo'
import type { MapProvider } from './provider'
import type { GameOptions } from './session'
import type { Spot } from './spots'

/** 出題地点。決まった一覧か、ゲームのたびに作る関数（ランダム出題） */
export type SpotSource = readonly Spot[] | (() => readonly Spot[])

/** 1ゲームを始めるのに要るもの。ゲームを始めるたびに、選ばれている地域のものを使う */
export interface GameSetup {
  /** 1ゲームごとに新しく作る地図サービス（デモ版か Google 版） */
  createProvider: () => MapProvider
  spots: SpotSource
  /** ラウンド数はゲーム全体で共通なので、ここでは決めない */
  options?: Omit<GameOptions, 'rounds'>
}

/** ホームで選べる出題地域 */
export interface RegionChoice extends GameSetup {
  id: string
  /** 「三重県」など。ないときは名前だけ出す */
  prefecture?: string
  name: string
  /** テーマの色（明るい画面・暗い画面）。ないときは、いつもの橙 */
  theme?: { light: string; dark: string }
  /**
   * 地域の形（結果カードに描く）。bounds はカードに映す範囲、credit は形のデータの出典。
   * land を渡すと、境界のうち陸と重なるところだけを描く（境界が海の上を含む地域のため）
   */
  outline?: {
    area: readonly (readonly LatLng[])[]
    land?: readonly (readonly LatLng[])[]
    bounds: Bounds
    credit: string
  }
  /** ふりかえりで、正解の場所を地図サービスで開くリンク。デモ版では持たない */
  placeLink?: (point: LatLng) => string
}

/** 画面に出す地域名（「三重県 川越町」） */
export function regionLabel(region: Pick<RegionChoice, 'prefecture' | 'name'>): string {
  return region.prefecture ? `${region.prefecture} ${region.name}` : region.name
}
