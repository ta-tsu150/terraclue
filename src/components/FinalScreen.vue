<script setup lang="ts">
import { computed, ref } from 'vue'
import { buildShareText, formatDistance, formatScore } from '../game/format'
import { MAX_ROUND_SCORE } from '../game/scoring'
import type { RoundResult } from '../game/session'

const props = defineProps<{
  results: readonly RoundResult[]
  rounds: number
  totalScore: number
}>()

const emit = defineEmits<{ replay: []; home: [] }>()

const copyMessage = ref('')
const shareText = computed(() => buildShareText(props.results, props.rounds))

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
    <h1 class="final__title">
      結果
    </h1>
    <p class="final__total">
      {{ formatScore(props.totalScore) }}
      <span>/ {{ formatScore(MAX_ROUND_SCORE * props.rounds) }}点</span>
    </p>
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
        >
          <td>{{ index + 1 }}</td>
          <td>{{ formatDistance(result.distanceMeters) }}</td>
          <td>{{ formatScore(result.score) }}</td>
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
  </main>
</template>

<style scoped>
.final {
  display: grid;
  justify-items: center;
  gap: 1rem;
  max-width: 32rem;
  margin: 0 auto;
  padding: 3rem 1.5rem;
}

.final__title {
  margin: 0;
}

.final__total {
  margin: 0;
  color: var(--text-h);
  font-size: 2.5rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.final__total span {
  color: var(--text);
  font-size: 1rem;
  font-weight: 400;
}

.final__table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}

.final__table th,
.final__table td {
  padding: 0.5rem;
  border-bottom: 1px solid var(--border);
  text-align: right;
}

.final__table th:first-child,
.final__table td:first-child {
  text-align: left;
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
  border-radius: 8px;
  font-family: var(--mono);
  white-space: pre-wrap;
  user-select: all;
}
</style>
