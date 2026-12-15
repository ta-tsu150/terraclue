import { haversineDistanceMeters, type LatLng } from './geo'
import type { MapProvider } from './provider'
import { calculateScore } from './scoring'
import { shuffleEnabledSpots, type Spot } from './spots'

export interface RoundResult {
  spotId: string
  /** 実際に表示したパノラマの位置。プレイヤーが移動しても変わらない */
  answer: LatLng
  guess: LatLng
  distanceMeters: number
  score: number
}

export interface GameOptions {
  /** ラウンド数。既定は 5（最大 25,000 点） */
  rounds?: number
  /** 採点の尺度（メートル）。calculateScore を参照 */
  scaleMeters?: number
  /** 出題順を決める乱数。テストで順番を固定するのに使う */
  random?: () => number
}

/**
 * 1ゲーム分の進行。地図サービスには MapProvider を通してだけ触る。
 *
 * 流れ：startRound → （プレイヤーがピンを置く）→ confirmGuess → startRound …
 * 最後のラウンドで confirmGuess すると isFinished が true になる。
 */
export class GameSession {
  readonly rounds: number
  readonly results: RoundResult[] = []
  private readonly provider: MapProvider
  private readonly scaleMeters: number
  private readonly queue: Spot[]
  private readonly stopListening: () => void
  private current: { spot: Spot; answer: LatLng } | null = null
  private guess: LatLng | null = null

  constructor(provider: MapProvider, spots: readonly Spot[], options: GameOptions = {}) {
    this.provider = provider
    this.rounds = options.rounds ?? 5
    this.scaleMeters = options.scaleMeters ?? 1_000
    this.queue = shuffleEnabledSpots(spots, options.random)
    if (this.queue.length < this.rounds) {
      throw new Error(`使える地点が ${this.queue.length} か所しかなく、${this.rounds} ラウンドに足りません`)
    }
    this.stopListening = provider.onGuess((guess) => {
      if (this.current) this.guess = guess
    })
  }

  /** 今のラウンド番号（1 から）。まだ始めていなければ 0 */
  get roundNumber(): number {
    return this.results.length + (this.current ? 1 : 0)
  }

  get isFinished(): boolean {
    return this.results.length >= this.rounds
  }

  get totalScore(): number {
    return this.results.reduce((sum, result) => sum + result.score, 0)
  }

  get currentGuess(): LatLng | null {
    return this.guess
  }

  /** 次の地点を出題する。パノラマがない地点は飛ばして、次の候補を試す */
  async startRound(): Promise<void> {
    if (this.isFinished) throw new Error('ゲームはもう終わっています')
    if (this.current) throw new Error('今のラウンドの回答がまだです')
    this.provider.clearRound()
    this.guess = null
    while (this.queue.length > 0) {
      const spot = this.queue.shift()!
      try {
        const answer = await this.provider.showPanorama(spot)
        this.current = { spot, answer }
        return
      } catch {
        // この地点は表示できなかった。残りの候補で続ける
      }
    }
    throw new Error('表示できる地点が足りず、ラウンドを始められません')
  }

  /** 置かれたピンで回答を確定し、採点する */
  confirmGuess(): RoundResult {
    if (!this.current) throw new Error('ラウンドが始まっていません')
    if (!this.guess) throw new Error('まだ地図にピンが置かれていません')
    const { spot, answer } = this.current
    const distanceMeters = haversineDistanceMeters(answer, this.guess)
    const result: RoundResult = {
      spotId: spot.id,
      answer,
      guess: this.guess,
      distanceMeters,
      score: calculateScore(distanceMeters, this.scaleMeters),
    }
    this.results.push(result)
    this.current = null
    this.provider.showResult(answer, result.guess)
    return result
  }

  /** ゲームの後のふりかえりを始める（MapProvider.startReview） */
  startReview(): void {
    if (!this.isFinished) throw new Error('ふりかえりは、ゲームが終わってからです')
    this.provider.startReview()
  }

  /** ふりかえりで、ラウンド（0 から）を見る */
  focusReview(index: number): void {
    if (!this.isFinished) throw new Error('ふりかえりは、ゲームが終わってからです')
    if (!Number.isInteger(index) || index < 0 || index >= this.results.length) {
      throw new Error(`ラウンド ${index + 1} はありません`)
    }
    this.provider.focusReview(index)
  }

  /** ふりかえりで、地図を全ラウンドが見える範囲に戻す */
  showReviewOverview(): void {
    if (!this.isFinished) throw new Error('ふりかえりは、ゲームが終わってからです')
    this.provider.showReviewOverview()
  }

  destroy(): void {
    this.stopListening()
    this.provider.destroy()
  }
}
