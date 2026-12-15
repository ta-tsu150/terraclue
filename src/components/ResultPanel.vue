<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCountUp } from '../composables/useCountUp'
import { formatDistance, formatScore } from '../game/format'
import { formatResetTime } from '../game/playLimit'
import { rankFor } from '../game/rank'
import { MAX_ROUND_SCORE } from '../game/scoring'
import type { RoundResult } from '../game/session'
import { regionLabel, type RegionChoice } from '../game/setup'
import ResultCardDialog from './ResultCardDialog.vue'

/**
 * 最終結果の欄。ゲームの画面（GameScreen）の地図の下に出す。
 * 上の風景と地図はゲーム中のものをそのまま使い、ここでラウンドを選ぶと、その場所に切り替わる（ふりかえり）。
 */
const props = defineProps<{
  results: readonly RoundResult[]
  rounds: number
  totalScore: number
  /** 遊んだ地域 */
  region: RegionChoice
  /** ふりかえりで見ているラウンド（0 から） */
  reviewIndex: number
  /** 地図に全ラウンドを映しているか */
  reviewOverview: boolean
  /** 今日あと何ゲーム遊べるか。数えないとき（デモ版）は null */
  playsLeft?: number | null
  dailyLimit?: number | null
  /** 上限まで遊んだとき、次に遊べるようになる時刻 */
  playsResetAt?: Date | null
}>()

const emit = defineEmits<{ replay: []; home: []; select: [index: number]; overview: [] }>()

/** 今日の分を遊びきったか。そのときは「もう一度遊ぶ」の代わりに、また遊べる時刻を出す */
const outOfPlays = computed(() => props.playsLeft === 0)
const resetLabel = computed(() => (props.playsResetAt ? formatResetTime(props.playsResetAt, new Date()) : null))

const maxScore = computed(() => MAX_ROUND_SCORE * props.rounds)
const rank = computed(() => rankFor(props.totalScore, maxScore.value))
const shownTotal = useCountUp(computed(() => props.totalScore), 1200)
const label = computed(() => regionLabel(props.region))

const selected = computed(() => props.results[props.reviewIndex] ?? null)
const placeLink = computed(() =>
  selected.value && props.region.placeLink ? props.region.placeLink(selected.value.answer) : null,
)

const cardOpen = ref(false)
</script>

<template>
  <div class="result">
    <header class="result__head">
      <p class="result__region">
        {{ label }}
      </p>
      <h1 class="result__title">
        <span class="result__rank">{{ rank.title }}</span>
        <span class="result__total">
          <span class="sr-only">{{ formatScore(props.totalScore) }}</span>
          <span aria-hidden="true">{{ formatScore(shownTotal) }}</span>
          <small>/ {{ formatScore(maxScore) }}点</small>
        </span>
      </h1>
      <p class="result__comment">
        {{ rank.comment }}
      </p>
    </header>

    <section
      class="result__review"
      aria-labelledby="result-review-title"
    >
      <div class="result__review-head">
        <h2
          id="result-review-title"
          class="result__review-title"
        >
          ふりかえり
        </h2>
        <button
          class="result__overview"
          type="button"
          :aria-pressed="props.reviewOverview"
          @click="emit('overview')"
        >
          地図で全体を見る
        </button>
      </div>
      <p class="result__hint">
        ラウンドを選ぶと、その場所の風景と地図に切り替わります。
      </p>
      <ol class="result__rounds">
        <li
          v-for="(result, index) in props.results"
          :key="index"
          :style="{ animationDelay: `${0.2 + index * 0.07}s` }"
        >
          <button
            class="result__round"
            type="button"
            :aria-current="index === props.reviewIndex ? 'true' : undefined"
            @click="emit('select', index)"
          >
            <span class="result__round-no">{{ index + 1 }}</span>
            <span class="result__round-distance">{{ formatDistance(result.distanceMeters) }}</span>
            <span
              class="result__bar"
              aria-hidden="true"
            >
              <span
                :style="{
                  transform: `scaleX(${result.score / MAX_ROUND_SCORE})`,
                  animationDelay: `${0.3 + index * 0.07}s`,
                }"
              />
            </span>
            <span class="result__round-score">{{ formatScore(result.score) }}<small>点</small></span>
          </button>
        </li>
      </ol>
      <a
        v-if="placeLink"
        class="result__link"
        :href="placeLink"
        target="_blank"
        rel="noopener noreferrer"
      >
        ラウンド {{ props.reviewIndex + 1 }} の場所を Google マップで開く
        <span aria-hidden="true">↗</span>
      </a>
    </section>

    <p
      v-if="outOfPlays"
      class="result__limit"
      role="status"
    >
      今日の {{ props.dailyLimit }} ゲームはこれでおしまい！<br>
      これ以上は開発者のお財布が泣いちゃうので、<strong>{{ resetLabel ?? '明日' }}</strong> からまた遊んでね。
    </p>

    <div class="result__actions">
      <button
        v-if="!outOfPlays"
        class="button button--primary"
        type="button"
        @click="emit('replay')"
      >
        もう一度遊ぶ
      </button>
      <button
        class="button"
        type="button"
        @click="cardOpen = true"
      >
        結果カードを作る
      </button>
      <button
        class="button button--quiet"
        type="button"
        @click="emit('home')"
      >
        ホームへ
      </button>
    </div>

    <ResultCardDialog
      v-if="cardOpen"
      :results="props.results"
      :rounds="props.rounds"
      :total-score="props.totalScore"
      :region="props.region"
      @close="cardOpen = false"
    />
  </div>
</template>

<style scoped>
.result {
  display: grid;
  gap: 1rem;
  padding: 1.25rem 1.25rem 1.5rem;
}

.result p,
.result h1,
.result h2 {
  margin: 0;
}

/* ---------- 点数 ---------- */

.result__head {
  display: grid;
  justify-items: center;
  gap: 0.25rem;
  padding: 1rem;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg);
  text-align: center;
  animation: card-in 0.6s var(--ease-spring) both;
}

.result__region {
  color: var(--accent);
  font-size: 0.9rem;
  font-weight: 700;
}

.result__title {
  display: grid;
  justify-items: center;
  gap: 0.35rem;
  font-size: inherit;
}

.result__rank {
  padding: 0.15rem 0.85rem;
  border-radius: 999px;
  color: var(--accent);
  font-weight: 800;
  background: var(--accent-soft);
  animation: rank-in 0.5s var(--ease-spring) 1.1s both;
}

.result__total {
  color: var(--text-h);
  font-size: 2.6rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.result__total small {
  margin-left: 0.3rem;
  color: var(--text);
  font-size: 0.95rem;
  font-weight: 500;
}

.result__comment {
  font-size: 0.85rem;
  animation: rank-in 0.5s ease 1.25s both;
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(16px) scale(0.97);
  }
}

@keyframes rank-in {
  from {
    opacity: 0;
    transform: scale(0.7);
  }
}

/* ---------- ふりかえり ---------- */

.result__review {
  display: grid;
  gap: 0.5rem;
}

.result__review-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.result__review-title {
  color: var(--text-h);
  font-size: 1rem;
}

.result__overview {
  padding: 0.3rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--text-h);
  font: inherit;
  font-size: 0.8rem;
  background: var(--surface);
  cursor: pointer;
}

.result__overview[aria-pressed='true'] {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.result__hint {
  font-size: 0.8rem;
}

.result__rounds {
  display: grid;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.result__rounds li {
  animation: row-in 0.45s var(--ease-out) both;
}

@keyframes row-in {
  from {
    opacity: 0;
    transform: translateX(-12px);
  }
}

.result__round {
  display: grid;
  grid-template-columns: 1.75rem 4.5rem minmax(0, 1fr) 4.75rem;
  gap: 0.6rem;
  align-items: center;
  width: 100%;
  padding: 0.5rem 0.65rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--text-h);
  font: inherit;
  font-variant-numeric: tabular-nums;
  text-align: left;
  background: var(--surface);
  cursor: pointer;
  transition:
    border-color 0.2s,
    background-color 0.2s;
}

.result__round:hover {
  border-color: color-mix(in srgb, var(--accent) 50%, var(--border));
}

.result__round[aria-current='true'] {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.result__round-no {
  display: grid;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  /* 地図の正解のピン（赤）と同じ色にして、どのピンか分かるようにする */
  background: #dc2626;
}

.result__round-distance {
  font-size: 0.9rem;
}

.result__round-score {
  font-weight: 700;
  text-align: right;
}

.result__round-score small {
  margin-left: 0.1rem;
  font-size: 0.75rem;
  font-weight: 500;
}

.result__bar {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--surface-2);
}

.result__bar span {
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

.result__link {
  justify-self: start;
  color: var(--accent);
  font-size: 0.85rem;
  font-weight: 600;
}

/* ---------- ボタン ---------- */

.result__limit {
  margin: 0;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 14px;
  font-size: 0.9rem;
  text-align: center;
  background: var(--bg);
}

.result__limit strong {
  color: var(--accent);
  white-space: nowrap;
}

.result__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
}

@media (max-width: 768px) {
  .result {
    gap: 0.85rem;
    padding: 0.85rem 0.85rem 1.25rem;
  }

  .result__head {
    padding: 0.75rem;
  }

  .result__total {
    font-size: 2.1rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .result__head,
  .result__rank,
  .result__comment,
  .result__rounds li,
  .result__bar span {
    animation: none;
  }
}
</style>
