import type { LatLng } from './geo'
import type { MapProvider } from './provider'
import type { Spot } from './spots'

export interface FakeMapProviderOptions {
  /** パノラマがない地点として扱う ID */
  unavailableSpotIds?: readonly string[]
  /** 指定座標からずれた位置のパノラマが出る状況を再現する */
  offset?: LatLng
}

/**
 * 通信をしない MapProvider。テストと、API キーなしでの画面確認に使う。
 * placeGuess で、プレイヤーが地図にピンを置いたのと同じことを起こせる。
 */
export class FakeMapProvider implements MapProvider {
  readonly shown: Spot[] = []
  readonly results: { answer: LatLng; guess: LatLng }[] = []
  mountCount = 0
  /** ふりかえりの操作の記録（'start'・'overview'・見たラウンドの番号） */
  readonly reviewLog: (number | 'start' | 'overview')[] = []
  private readonly listeners = new Set<(guess: LatLng) => void>()
  private readonly failureListeners = new Set<(error: Error) => void>()

  private readonly options: FakeMapProviderOptions

  constructor(options: FakeMapProviderOptions = {}) {
    this.options = options
  }

  async mount(): Promise<void> {
    this.mountCount += 1
  }

  async showPanorama(spot: Spot): Promise<LatLng> {
    if (this.options.unavailableSpotIds?.includes(spot.id)) {
      throw new Error(`パノラマがない地点: ${spot.id}`)
    }
    this.shown.push(spot)
    const offset = this.options.offset ?? { lat: 0, lng: 0 }
    return { lat: spot.lat + offset.lat, lng: spot.lng + offset.lng }
  }

  onGuess(listener: (guess: LatLng) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  onFailure(listener: (error: Error) => void): () => void {
    this.failureListeners.add(listener)
    return () => this.failureListeners.delete(listener)
  }

  /** API キーが使えなくなったときのような、続けられない失敗を起こす */
  failWith(error: Error): void {
    for (const listener of [...this.failureListeners]) listener(error)
  }

  placeGuess(guess: LatLng): void {
    for (const listener of this.listeners) listener(guess)
  }

  showResult(answer: LatLng, guess: LatLng): void {
    this.results.push({ answer, guess })
  }

  clearRound(): void {}

  startReview(): void {
    this.reviewLog.push('start')
  }

  focusReview(index: number): void {
    this.reviewLog.push(index)
  }

  showReviewOverview(): void {
    this.reviewLog.push('overview')
  }

  destroy(): void {
    this.listeners.clear()
    this.failureListeners.clear()
  }
}
