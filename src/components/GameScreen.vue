<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import type { GamePhase } from '../composables/useGame'
import { formatDistance, formatScore } from '../game/format'
import type { RoundResult } from '../game/session'

const props = defineProps<{
  phase: GamePhase
  roundNumber: number
  rounds: number
  hasGuess: boolean
  lastResult: RoundResult | null
  totalScore: number
  isLastRound: boolean
}>()

const emit = defineEmits<{
  ready: [targets: { panorama: HTMLElement; map: HTMLElement }]
  confirm: []
  next: []
  quit: []
}>()

// 地図サービスがこの2つの要素の中身を作る。Vue はこの中に何も描かない
const panoramaEl = useTemplateRef<HTMLElement>('panorama')
const mapEl = useTemplateRef<HTMLElement>('map')

onMounted(() => {
  if (panoramaEl.value && mapEl.value) emit('ready', { panorama: panoramaEl.value, map: mapEl.value })
})
</script>

<template>
  <main class="game">
    <!-- 地図サービスの帰属表示を隠さないよう、パノラマと地図の上には何も重ねない -->
    <div
      ref="panorama"
      class="game__panorama"
    />
    <aside class="game__side">
      <header class="game__status">
        <span>ラウンド {{ props.roundNumber }} / {{ props.rounds }}</span>
        <span>合計 {{ formatScore(props.totalScore) }}点</span>
      </header>
      <div
        ref="map"
        class="game__map"
      />
      <section
        class="game__panel"
        aria-live="polite"
      >
        <template v-if="props.phase === 'roundResult' && props.lastResult">
          <p class="game__score">
            {{ formatScore(props.lastResult.score) }}点
          </p>
          <p class="game__distance">
            正解まで {{ formatDistance(props.lastResult.distanceMeters) }}
          </p>
          <button
            class="button button--primary"
            type="button"
            @click="emit('next')"
          >
            {{ props.isLastRound ? '最終結果へ' : '次のラウンドへ' }}
          </button>
        </template>
        <template v-else>
          <p class="game__hint">
            {{ props.phase === 'loading' ? '読み込み中…' : props.hasGuess ? 'この場所でよければ回答する' : '地図をクリックしてピンを置く' }}
          </p>
          <button
            class="button button--primary"
            type="button"
            :disabled="props.phase !== 'guessing' || !props.hasGuess"
            @click="emit('confirm')"
          >
            回答する
          </button>
        </template>
        <button
          class="button button--quiet"
          type="button"
          @click="emit('quit')"
        >
          やめる
        </button>
      </section>
    </aside>
  </main>
</template>

<style scoped>
.game {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 22rem;
  height: 100dvh;
}

.game__panorama {
  min-height: 0;
  background: #222;
}

.game__side {
  display: grid;
  grid-template-rows: auto minmax(12rem, 1fr) auto;
  min-height: 0;
  border-left: 1px solid var(--border);
}

.game__status {
  display: flex;
  justify-content: space-between;
  padding: 0.75rem 1rem;
  color: var(--text-h);
  font-variant-numeric: tabular-nums;
}

.game__map {
  min-height: 0;
}

.game__panel {
  display: grid;
  align-content: start;
  gap: 0.5rem;
  /* 回答中と結果表示で高さが変わると地図が伸び縮みするので、結果表示に合わせて固定する */
  min-height: 10.5rem;
  padding: 1rem;
  border-top: 1px solid var(--border);
}

.game__panel p {
  margin: 0;
}

.game__score {
  color: var(--text-h);
  font-size: 1.75rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

/* スマートフォン：上に風景、下に地図。回答ボタンまでスクロールせずに届くよう、全体を画面の高さに収める */
@media (max-width: 768px) {
  .game {
    grid-template-columns: 1fr;
    grid-template-rows: 38dvh minmax(0, 1fr);
  }

  .game__side {
    grid-template-rows: auto minmax(0, 1fr) auto;
    border-left: 0;
  }

  .game__status {
    padding: 0.5rem 0.75rem;
  }

  .game__panel {
    min-height: 9rem;
    padding: 0.75rem;
  }

  .game__score {
    font-size: 1.4rem;
  }
}
</style>
