<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCountUp } from '../composables/useCountUp'
import { buildShareText, formatDistance, formatScore } from '../game/format'
import { rankFor } from '../game/rank'
import { MAX_ROUND_SCORE } from '../game/scoring'
import type { RoundResult } from '../game/session'
import TopoBackdrop from './TopoBackdrop.vue'

const props = defineProps<{
  results: readonly RoundResult[]
  rounds: number
  totalScore: number
  /** 遊んだ地域（「三重県 川越町」）。結果の文に入れる */
  regionLabel?: string
}>()

const emit = defineEmits<{ replay: []; home: [] }>()

const maxScore = computed(() => MAX_ROUND_SCORE * props.rounds)
const rank = computed(() => rankFor(props.totalScore, maxScore.value))
const shownTotal = useCountUp(computed(() => props.totalScore), 1200)

const copyMessage = ref('')
const shareText = computed(() => buildShareText(props.results, props.rounds, props.regionLabel))

async function copyResult(): Promise<void> {
  try {
    await navigator.clipboard.writeText(shareText.value)
    copyMessage.value = 'コピーしました'
  } catch {
    copyMessage.value = 'コピーできませんでした。下の文を選んでコピーしてください'
  }
}
</script>

<template>
  <main class="final">
    <TopoBackdrop />
    <div class="final__inner">
      <h1 class="final__title">
        結果
      </h1>
      <p
        v-if="props.regionLabel"
        class="final__region"
      >
        {{ props.regionLabel }}
      </p>
      <div class="final__card">
        <p class="final__rank">
          {{ rank.title }}
        </p>
        <p class="final__total">
          <span class="sr-only">{{ formatScore(props.totalScore) }}</span>
          <span aria-hidden="true">{{ formatScore(shownTotal) }}</span>
          <small>/ {{ formatScore(maxScore) }}点</small>
        </p>
        <p class="final__comment">
          {{ rank.comment }}
        </p>
      </div>

      <table class="final__table">
        <thead>
          <tr>
            <th scope="col">
              ラウンド
            </th>
            <th scope="col">
              距離
            </th>
            <th scope="col">
              得点
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(result, index) in props.results"
            :key="index"
            :style="{ animationDelay: `${0.35 + index * 0.08}s` }"
          >
            <td>{{ index + 1 }}</td>
            <td>{{ formatDistance(result.distanceMeters) }}</td>
            <td class="final__score-cell">
              <span
                class="final__bar"
                aria-hidden="true"
              >
                <span
                  :style="{
                    transform: `scaleX(${result.score / MAX_ROUND_SCORE})`,
                    animationDelay: `${0.45 + index * 0.08}s`,
                  }"
                />
              </span>
              {{ formatScore(result.score) }}
            </td>
          </tr>
        </tbody>
      </table>

      <div class="final__actions">
        <button
          class="button button--primary"
          type="button"
          @click="emit('replay')"
        >
          もう一度遊ぶ
        </button>
        <button
          class="button"
          type="button"
          @click="copyResult"
        >
          結果をコピー
        </button>
        <button
          class="button button--quiet"
          type="button"
          @click="emit('home')"
        >
          ホームへ
        </button>
      </div>
      <p
        class="final__copy-message"
        aria-live="polite"
      >
        {{ copyMessage }}
      </p>
      <pre
        v-if="copyMessage && copyMessage !== 'コピーしました'"
        class="final__share"
      >{{ shareText }}</pre>
    </div>
  </main>
</template>

<style scoped>
.final {
  position: relative;
  min-height: 100dvh;
  overflow: hidden;
}

.final__inner {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 1rem;
  max-width: 30rem;
  margin: 0 auto;
  padding: 2.5rem 1.25rem;
}

.final__title {
  margin: 0;
  font-size: 1rem;
  letter-spacing: 0.3em;
  color: var(--text);
}

.final__region {
  margin: -0.5rem 0 0;
  color: var(--accent);
  font-weight: 700;
}

.final__card {
  display: grid;
  justify-items: center;
  width: 100%;
  padding: 1.5rem 1rem;
  border: 1px solid var(--border);
  border-radius: 20px;
  box-sizing: border-box;
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  box-shadow: var(--shadow);
  animation: card-in 0.6s var(--ease-spring) both;
}

.final__card p {
  margin: 0;
}

.final__rank {
  padding: 0.2rem 0.9rem;
  border-radius: 999px;
  color: var(--accent);
  font-weight: 800;
  background: var(--accent-soft);
  animation: rank-in 0.5s var(--ease-spring) 1.1s both;
}

.final__total {
  margin-top: 0.5rem !important;
  color: var(--text-h);
  font-size: 3rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.final__total small {
  margin-left: 0.3rem;
  color: var(--text);
  font-size: 1rem;
  font-weight: 500;
}

.final__comment {
  margin-top: 0.25rem !important;
  font-size: 0.9rem;
  animation: rank-in 0.5s ease 1.25s both;
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(20px) scale(0.96);
  }
}

@keyframes rank-in {
  from {
    opacity: 0;
    transform: scale(0.7);
  }
}

.final__table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}

.final__table th {
  font-size: 0.8rem;
  font-weight: 500;
}

.final__table th,
.final__table td {
  padding: 0.55rem 0.5rem;
  border-bottom: 1px solid var(--border);
  text-align: right;
}

.final__table th:first-child,
.final__table td:first-child {
  text-align: left;
}

.final__table tbody tr {
  animation: row-in 0.45s var(--ease-out) both;
}

.final__table td {
  color: var(--text-h);
}

@keyframes row-in {
  from {
    opacity: 0;
    transform: translateX(-12px);
  }
}

.final__score-cell {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  justify-content: flex-end;
  font-weight: 700;
}

.final__bar {
  width: 4.5rem;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--surface-2);
}

.final__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--forest), var(--accent));
  transform-origin: left;
  animation: bar-grow 0.7s var(--ease-out) both;
}

@keyframes bar-grow {
  from {
    transform: scaleX(0);
  }
}

.final__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
}

.final__copy-message {
  min-height: 1.5em;
  margin: 0;
  font-size: 0.9rem;
}

.final__share {
  width: 100%;
  margin: 0;
  padding: 0.75rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  box-sizing: border-box;
  font-family: var(--mono);
  white-space: pre-wrap;
  user-select: all;
  background: var(--surface);
}
</style>
