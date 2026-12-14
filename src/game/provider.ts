import type { LatLng } from './geo'
import type { Spot } from './spots'

/**
 * 地図サービスとの境目。ゲームの進行はこの形だけに依存する。
 *
 * Google の規約では Street View と Google 以外の地図を一緒に使えないので、
 * 「全部 Google」か「全部 Google 以外（自前撮影の 360° 写真＋地理院タイルなど）」の
 * どちらかを、この実装ごと差し替える。テストではフェイクの実装を使う。
 *
 * 費用の約束：パノラマと地図は mount で1回ずつだけ作り、ラウンドが変わっても作り直さない。
 * Google の場合、作り直すたびに1回課金される（調査レポートの「1ゲームで地図1・パノラマ1」）。
 */
export interface MapProvider {
  /** パノラマと回答用地図を、渡された要素の中に1回だけ作る */
  mount(targets: { panorama: HTMLElement; map: HTMLElement }): Promise<void>
  /**
   * 地点のパノラマを表示し、実際に表示した位置を返す。指定した座標の近くの別のパノラマが出ることがあるので、
   * 採点にはこの戻り値を使う。表示できる画像がない地点では reject する（呼び出し側は別の地点に切り替える）。
   */
  showPanorama(spot: Spot): Promise<LatLng>
  /** プレイヤーが地図上に回答ピンを置く（動かす）たびに呼ばれる。戻り値で登録を解除する */
  onGuess(listener: (guess: LatLng) => void): () => void
  /** 正解と回答を地図に表示する（ピン2つと、その間の線） */
  showResult(answer: LatLng, guess: LatLng): void
  /** 次のラウンドに向けて、ピンや線を消す。パノラマと地図そのものは残す */
  clearRound(): void
  /**
   * 遊び続けられない失敗（API キーが使えないなど）を知らせてもらう。戻り値で登録を解除する。
   * 失敗が起きない実装（デモ版など）は持たなくてよい。
   */
  onFailure?(listener: (error: Error) => void): () => void
  /** ゲームを終えるときに後片付けする */
  destroy(): void
}
