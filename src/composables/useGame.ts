import { computed, markRaw, ref, shallowRef } from 'vue'
import type { PlayLimit } from '../game/playLimit'
import { GameSession, type RoundResult } from '../game/session'
import type { GameSetup } from '../game/setup'

/**
 * 画面の状態。開発資料 7.3 の「ゲーム開始前／ロード中／回答中／ラウンド結果／最終結果／エラー」に対応する。
 */
export type GamePhase = 'home' | 'loading' | 'guessing' | 'roundResult' | 'final' | 'error'

/*
 * 最終結果（final）でも、地図とパノラマは片付けずに残し、ふりかえりに使う（作り直さないので、読み込みは増えない）。
 * ホームへ戻る・もう一度遊ぶ・画面を離れるときに片付ける。
 */

/**
 * GameSession を画面から使うためのつなぎ。
 *
 * 地図とパノラマは begin のときに1回だけ作り（MapProvider.mount）、ラウンドをまたいで使い回す。
 * 新しいゲームを始めるたびに provider も作り直すので、Google 版では1ゲームにつき地図1回・パノラマ1回の課金になる。
 *
 * getSetup は、ゲームを始めるたびに呼ぶ。ホームで選ばれている地域の地図サービス・地点・採点を返す。
 *
 * playLimit を渡すと、1日に遊べるゲーム数を数える（地図を作る begin のときに1ゲームと数える）。
 * roundIntroMs を渡すと、各ラウンドの読み込み画面（「ROUND 2 / 5」）を少なくともその時間は見せる。
 * rounds は1ゲームのラウンド数（どの地域でも同じ。省略すると5）。
 */
export interface GameExtras {
  playLimit?: PlayLimit | null
  roundIntroMs?: number
  rounds?: number
}

export function useGame(getSetup: () => GameSetup, extras: GameExtras = {}) {
  const playLimit = extras.playLimit ?? null
  const roundIntroMs = extras.roundIntroMs ?? 0
  const phase = ref<GamePhase>('home')
  const roundNumber = ref(0)
  const hasGuess = ref(false)
  const results = shallowRef<readonly RoundResult[]>([])
  const errorMessage = ref('')
  const rounds = extras.rounds ?? 5
  /** 何ゲーム目か。ゲームの画面は、ゲームごとに作り直す（地図の要素を新しくして、ready から始める） */
  const gameId = ref(0)
  /** ふりかえりで見ているラウンド（0 から） */
  const reviewIndex = ref(0)
  /** ふりかえりで、地図に全ラウンドを映しているか */
  const reviewOverview = ref(true)

  /** 今日あと何ゲーム遊べるか。数えないとき（デモ版）は null */
  const playsLeft = ref<number | null>(playLimit?.remaining() ?? null)
  /** 上限まで遊んだとき、次に遊べるようになる時刻。まだ遊べるとき・数えないときは null */
  const playsResetAt = ref<Date | null>(null)
  let resetTimer: ReturnType<typeof setTimeout> | null = null

  let session: GameSession | null = null
  let stopGuessListener: (() => void) | null = null
  let stopFailureListener: (() => void) | null = null

  const lastResult = computed(() => results.value.at(-1) ?? null)
  const totalScore = computed(() => results.value.reduce((sum, result) => sum + result.score, 0))
  const isLastRound = computed(() => results.value.length >= rounds)

  /** ホームの「はじめる」。地図の要素が画面に出てから begin が呼ばれる */
  function requestStart(): void {
    dispose()
    refreshPlaysLeft()
    if (playsLeft.value === 0) {
      phase.value = 'home'
      return
    }
    gameId.value += 1
    results.value = []
    roundNumber.value = 0
    hasGuess.value = false
    errorMessage.value = ''
    phase.value = 'loading'
  }

  /** 地図とパノラマを作り、1ラウンド目を出題する */
  async function begin(targets: { panorama: HTMLElement; map: HTMLElement }): Promise<void> {
    if (phase.value !== 'loading' || session) return
    // 地図を作る直前に数える（ここで数えれば、課金される読み込みと回数がそろう）
    if (playLimit && !playLimit.consume()) {
      refreshPlaysLeft()
      phase.value = 'home'
      return
    }
    refreshPlaysLeft()
    try {
      const setup = getSetup()
      const provider = markRaw(setup.createProvider())
      const list = typeof setup.spots === 'function' ? setup.spots() : setup.spots
      session = markRaw(new GameSession(provider, list, { ...setup.options, rounds }))
      stopGuessListener = provider.onGuess(() => {
        if (phase.value === 'guessing') hasGuess.value = true
      })
      stopFailureListener = provider.onFailure?.((error) => fail(error)) ?? null
      await provider.mount(targets)
      await startRound()
    } catch (error) {
      fail(error)
    }
  }

  /** 置いたピンで回答を確定する */
  function confirm(): void {
    if (!session || phase.value !== 'guessing' || !hasGuess.value) return
    try {
      session.confirmGuess()
      results.value = [...session.results]
      phase.value = 'roundResult'
    } catch (error) {
      fail(error)
    }
  }

  /** ラウンド結果から次へ進む。最後のラウンドなら最終結果へ */
  async function next(): Promise<void> {
    if (!session || phase.value !== 'roundResult') return
    if (session.isFinished) {
      try {
        session.startReview()
      } catch (error) {
        fail(error)
        return
      }
      reviewIndex.value = 0
      reviewOverview.value = true
      phase.value = 'final'
      return
    }
    phase.value = 'loading'
    try {
      await startRound()
    } catch (error) {
      fail(error)
    }
  }

  /** ふりかえりで、ラウンド（0 から）の風景と地図に切り替える */
  function selectReview(index: number): void {
    if (!session || phase.value !== 'final') return
    try {
      session.focusReview(index)
    } catch (error) {
      fail(error)
      return
    }
    reviewIndex.value = index
    reviewOverview.value = false
  }

  /** ふりかえりで、地図を全ラウンドが見える範囲に戻す */
  function showReviewOverview(): void {
    if (!session || phase.value !== 'final') return
    session.showReviewOverview()
    reviewOverview.value = true
  }

  function backHome(): void {
    dispose()
    refreshPlaysLeft()
    phase.value = 'home'
  }

  /**
   * 残りの回数を数え直す。使い切ったときは、戻る時刻に自動で数え直す
   * （ホームや結果の画面を開いたまま時刻を過ぎても、また遊べるようにする）
   */
  function refreshPlaysLeft(): void {
    if (!playLimit) return
    playsLeft.value = playLimit.remaining()
    if (resetTimer) clearTimeout(resetTimer)
    resetTimer = null
    if (playsLeft.value > 0) {
      playsResetAt.value = null
      return
    }
    playsResetAt.value = playLimit.resetsAt()
    // 少し遅らせて、確実に日付が変わってから数える
    resetTimer = setTimeout(refreshPlaysLeft, Math.max(0, playsResetAt.value.getTime() - Date.now()) + 1000)
  }
  refreshPlaysLeft()

  /** 地図とパノラマを片付ける。画面を離れるときにも呼ぶ */
  function dispose(): void {
    if (resetTimer) clearTimeout(resetTimer)
    resetTimer = null
    stopGuessListener?.()
    stopGuessListener = null
    stopFailureListener?.()
    stopFailureListener = null
    session?.destroy()
    session = null
  }

  async function startRound(): Promise<void> {
    const current = session
    if (!current) return
    hasGuess.value = false
    const startedAt = Date.now()
    await current.startRound()
    const rest = roundIntroMs - (Date.now() - startedAt)
    if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest))
    // 待つ間にやめた・別のゲームを始めたときは、何もしない
    if (session !== current) return
    roundNumber.value = current.roundNumber
    phase.value = 'guessing'
  }

  function fail(error: unknown): void {
    dispose()
    errorMessage.value = error instanceof Error ? error.message : String(error)
    phase.value = 'error'
  }

  return {
    phase,
    rounds,
    playsLeft,
    playsResetAt,
    dailyLimit: playLimit?.limit ?? null,
    gameId,
    reviewIndex,
    reviewOverview,
    roundNumber,
    hasGuess,
    results,
    lastResult,
    totalScore,
    isLastRound,
    errorMessage,
    requestStart,
    begin,
    confirm,
    next,
    selectReview,
    showReviewOverview,
    backHome,
    dispose,
  }
}

export type Game = ReturnType<typeof useGame>
