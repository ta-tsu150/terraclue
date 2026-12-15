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
  /**
   * ゲームの後のふりかえりを始める。遊んだラウンド（showResult を呼んだ順）の正解と回答を地図に全部出し、
   * 地図を全体が見える範囲にして、1ラウンド目の風景に戻す。ふりかえりでも、出題のときと同じく風景の中は動けない。
   * 地図とパノラマは作り直さない（費用の約束のとおり、読み込みは増えない）。
   */
  startReview(): void
  /** ふりかえりで、ラウンド（0 から）の風景を出し、地図をそのラウンドの正解と回答に寄せる */
  focusReview(index: number): void
  /** ふりかえりで、地図を全ラウンドの正解と回答が見える範囲に戻す（風景はそのまま） */
  showReviewOverview(): void
  /** ゲームを終えるときに後片付けする */
  destroy(): void
}
