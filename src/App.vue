<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import BrandMark from './components/BrandMark.vue'
import FinalScreen from './components/FinalScreen.vue'
import GameScreen from './components/GameScreen.vue'
import HomeScreen from './components/HomeScreen.vue'
import IntroOverlay from './components/IntroOverlay.vue'
import { useGame, type SpotSource } from './composables/useGame'
import type { PlayLimit } from './game/playLimit'
import type { MapProvider } from './game/provider'
import type { GameOptions } from './game/session'

const props = defineProps<{
  /** 1ゲームごとに新しく作る地図サービス（デモ版か Google 版） */
  createProvider: () => MapProvider
  /** 出題地点。決まった一覧か、ゲームのたびに作る関数（ランダム出題） */
  spots: SpotSource
  regionName: string
  isDemo: boolean
  options?: GameOptions
  /** 1日に遊べるゲーム数の上限。課金のないデモ版では渡さない */
  playLimit?: PlayLimit | null
  /** 地図以外に使ったデータの出典（ホームに出す） */
  credits?: readonly string[]
  /** 最初の演出を出すか（main.ts が決める） */
  showIntro?: boolean
  /** 各ラウンドの読み込み画面を、少なくとも見せる時間（ms） */
  roundIntroMs?: number
}>()

// 演出の幕が上がり始めたら画面を出す（ホームの動きが、幕の下から見えるように）
const introVisible = ref(props.showIntro ?? false)
const screensVisible = ref(!introVisible.value)

// props は起動時に main.ts から1回だけ渡され、途中で変わらない
const game = useGame(props.createProvider, props.spots, props.options, {
  playLimit: props.playLimit,
  roundIntroMs: props.roundIntroMs,
})
const { phase, playsLeft, roundNumber, hasGuess, lastResult, totalScore, isLastRound, results, errorMessage } = game

onBeforeUnmount(() => game.dispose())
</script>

<template>
  <IntroOverlay
    v-if="introVisible"
    @reveal="screensVisible = true"
    @done="introVisible = false"
  />
  <Transition
    name="screen"
    mode="out-in"
  >
    <HomeScreen
      v-if="screensVisible && phase === 'home'"
      :region-name="props.regionName"
      :rounds="game.rounds"
      :is-demo="props.isDemo"
      :plays-left="playsLeft"
      :daily-limit="game.dailyLimit"
      :credits="props.credits ?? []"
      @start="game.requestStart"
    />
    <GameScreen
      v-else-if="phase === 'loading' || phase === 'guessing' || phase === 'roundResult'"
      :phase="phase"
      :round-number="roundNumber"
      :rounds="game.rounds"
      :has-guess="hasGuess"
      :last-result="lastResult"
      :total-score="totalScore"
      :is-last-round="isLastRound"
      @ready="game.begin"
      @confirm="game.confirm"
      @next="game.next"
      @quit="game.backHome"
    />
    <FinalScreen
      v-else-if="phase === 'final'"
      :results="results"
      :rounds="game.rounds"
      :total-score="totalScore"
      @replay="game.requestStart"
      @home="game.backHome"
    />
    <main
      v-else-if="phase === 'error'"
      class="error"
      role="alert"
    >
      <BrandMark :size="40" />
      <h1>うまく始められませんでした</h1>
      <p>{{ errorMessage }}</p>
      <button
        class="button button--primary"
        type="button"
        @click="game.backHome"
      >
        ホームへ
      </button>
    </main>
  </Transition>
</template>

<style scoped>
.error {
  display: grid;
  justify-items: center;
  gap: 1rem;
  max-width: 30rem;
  margin: 0 auto;
  padding: 5rem 1.5rem;
  text-align: center;
}

.error h1,
.error p {
  margin: 0;
}

.error :deep(.brand-mark) {
  filter: grayscale(0.6);
  transform: rotate(-12deg);
}
</style>
