<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import FinalScreen from './components/FinalScreen.vue'
import GameScreen from './components/GameScreen.vue'
import HomeScreen from './components/HomeScreen.vue'
import { useGame } from './composables/useGame'
import type { PlayLimit } from './game/playLimit'
import type { MapProvider } from './game/provider'
import type { GameOptions } from './game/session'
import type { Spot } from './game/spots'

const props = defineProps<{
  /** 1ゲームごとに新しく作る地図サービス（デモ版か Google 版） */
  createProvider: () => MapProvider
  spots: readonly Spot[]
  regionName: string
  isDemo: boolean
  options?: GameOptions
  /** 1日に遊べるゲーム数の上限。課金のないデモ版では渡さない */
  playLimit?: PlayLimit | null
}>()

// props は起動時に main.ts から1回だけ渡され、途中で変わらない
const game = useGame(props.createProvider, props.spots, props.options, props.playLimit ?? null)
const { phase, playsLeft, roundNumber, hasGuess, lastResult, totalScore, isLastRound, results, errorMessage } = game

onBeforeUnmount(() => game.dispose())
</script>

<template>
  <HomeScreen
    v-if="phase === 'home'"
    :region-name="props.regionName"
    :rounds="game.rounds"
    :is-demo="props.isDemo"
    :plays-left="playsLeft"
    :daily-limit="game.dailyLimit"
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
    v-else
    class="error"
    role="alert"
  >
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
</template>

<style scoped>
.error {
  display: grid;
  justify-items: center;
  gap: 1rem;
  max-width: 32rem;
  margin: 0 auto;
  padding: 4rem 1.5rem;
  text-align: center;
}
</style>
