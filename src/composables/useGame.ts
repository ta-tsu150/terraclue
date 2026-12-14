import { computed, markRaw, ref, shallowRef } from 'vue'
import type { PlayLimit } from '../game/playLimit'
import type { MapProvider } from '../game/provider'
import { GameSession, type GameOptions, type RoundResult } from '../game/session'
import type { Spot } from '../game/spots'

/**
 * 画面の状態。開発資料 7.3 の「ゲーム開始前／ロード中／回答中／ラウンド結果／最終結果／エラー」に対応する。
 */
export type GamePhase = 'home' | 'loading' | 'guessing' | 'roundResult' | 'final' | 'error'

/**
 * GameSession を画面から使うためのつなぎ。
 *
 * 地図とパノラマは begin のときに1回だけ作り（MapProvider.mount）、ラウンドをまたいで使い回す。
 * 新しいゲームを始めるたびに provider も作り直すので、Google 版では1ゲームにつき地図1回・パノラマ1回の課金になる。
 *
 * playLimit を渡すと、1日に遊べるゲーム数を数える（地図を作る begin のときに1ゲームと数える）。
 * roundIntroMs を渡すと、各ラウンドの読み込み画面（「ROUND 2 / 5」）を少なくともその時間は見せる。
 */
export interface GameExtras {
  playLimit?: PlayLimit | null
  roundIntroMs?: number
}

/** 出題地点。決まった一覧か、ゲームのたびに作る関数（ランダム出題） */
export type SpotSource = readonly Spot[] | (() => readonly Spot[])

export function useGame(
  createProvider: () => MapProvider,
  spots: SpotSource,
  options: GameOptions = {},
  extras: GameExtras = {},
) {
  const playLimit = extras.playLimit ?? null
  const roundIntroMs = extras.roundIntroMs ?? 0
  const phase = ref<GamePhase>('home')
  const roundNumber = ref(0)
  const hasGuess = ref(false)
  const results = shallowRef<readonly RoundResult[]>([])
  const errorMessage = ref('')
  const rounds = options.rounds ?? 5

  /** 今日あと何ゲーム遊べるか。数えないとき（デモ版）は null */
  const playsLeft = ref<number | null>(playLimit?.remaining() ?? null)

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
      const provider = markRaw(createProvider())
      const list = typeof spots === 'function' ? spots() : spots
      session = markRaw(new GameSession(provider, list, options))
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
      dispose()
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

  function backHome(): void {
    dispose()
    refreshPlaysLeft()
    phase.value = 'home'
  }

  function refreshPlaysLeft(): void {
    if (playLimit) playsLeft.value = playLimit.remaining()
  }

  /** 地図とパノラマを片付ける。画面を離れるときにも呼ぶ */
  function dispose(): void {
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
    dailyLimit: playLimit?.limit ?? null,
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
    backHome,
    dispose,
  }
}

export type Game = ReturnType<typeof useGame>
