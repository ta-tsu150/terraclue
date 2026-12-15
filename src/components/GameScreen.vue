<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { GamePhase } from '../composables/useGame'
import { useCountUp } from '../composables/useCountUp'
import { formatDistance, formatScore } from '../game/format'
import { MAX_ROUND_SCORE } from '../game/scoring'
import type { RoundResult } from '../game/session'
import BrandMark from './BrandMark.vue'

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
const finalEl = useTemplateRef<HTMLElement>('final')

onMounted(() => {
  if (panoramaEl.value && mapEl.value) emit('ready', { panorama: panoramaEl.value, map: mapEl.value })
})

/** 読み込み中は、これから始まるラウンドの番号を出す */
const upcomingRound = computed(() => (props.phase === 'loading' ? props.roundNumber + 1 : props.roundNumber))
const roundScore = computed(() => (props.phase === 'roundResult' ? (props.lastResult?.score ?? 0) : 0))
const shownScore = useCountUp(roundScore)
const shownTotal = useCountUp(computed(() => props.totalScore), 500)

/** 指で操作する端末（スマートフォンなど）では「タップ」と言う */
const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
const hint = computed(() => {
  if (props.phase === 'loading') return '読み込み中…'
  if (props.hasGuess) return 'この場所でよければ回答する'
  return touch ? '地図をタップしてピンを置く' : '地図をクリックしてピンを置く'
})

/**
 * 風景を広げる（地図と下の欄を一時的に隠して、風景を画面いっぱいにする）。
 * Google の全画面ボタンが使えない端末（iPhone。ページの一部を全画面にする機能がない）だけに出す。
 * PC や Android では Google の全画面ボタンが出るので、ボタンが2つにならないよう出さない。
 * ラウンドが変わったら元に戻す（地図と回答のボタンが隠れたままにならないように）。
 */
function supportsElementFullscreen(): boolean {
  const doc = document as Document & { webkitFullscreenEnabled?: boolean }
  return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled)
}
const canExpand = !supportsElementFullscreen()
const expanded = ref(false)
const showExpand = computed(() => canExpand && props.phase !== 'loading')
watch(
  () => [props.phase, props.roundNumber],
  () => {
    expanded.value = false
  },
)

/**
 * 最終結果は、点数の見出しから見せる（いちばん上から）。
 * iPhone で、最終結果に進んだときに結果の欄が途中までスクロールされた状態で出ることがあった（原因は特定できていない）。
 * そこで、出したときに一番上にして、その後しばらくは、遊ぶ人が触る前に勝手にスクロールされたら一番上に戻す。
 * 遊ぶ人が触ったら（指・マウス・ホイール・キー）、それ以降は何もしない。
 */
const KEEP_FINAL_TOP_MS = 1500
const USER_SCROLL_EVENTS = ['touchstart', 'pointerdown', 'wheel', 'keydown'] as const

function keepFinalAtTop(element: HTMLElement): void {
  element.scrollTop = 0
  const until = performance.now() + KEEP_FINAL_TOP_MS
  const stop = () => {
    element.removeEventListener('scroll', onScroll)
    for (const type of USER_SCROLL_EVENTS) element.removeEventListener(type, stop)
  }
  const onScroll = () => {
    if (performance.now() > until) stop()
    else if (element.scrollTop !== 0) element.scrollTop = 0
  }
  element.addEventListener('scroll', onScroll, { passive: true })
  for (const type of USER_SCROLL_EVENTS) element.addEventListener(type, stop, { passive: true, once: true })
  window.setTimeout(stop, KEEP_FINAL_TOP_MS)
}


// 一時的な調査用（?debug=scroll のときだけ、最終結果のスクロールを記録する）。原因が分かったら消す。
// 最終結果を出した瞬間から記録できるよう、ゲームの画面を出したときに先に読み込んでおく
const scrollDebug =
  new URLSearchParams(window.location.search).get('debug') === 'scroll' ? import('../dev/scrollDebug') : null

watch(finalEl, (element) => {
  if (!element) return
  void scrollDebug?.then(({ startScrollDebug }) => startScrollDebug(element))
  keepFinalAtTop(element)
})

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && expanded.value) expanded.value = false
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

const verdict = computed(() => {
  const score = props.lastResult?.score ?? 0
  if (score >= MAX_ROUND_SCORE * 0.9) return 'ピタリ！'
  if (score >= MAX_ROUND_SCORE * 0.6) return 'おしい！'
  if (score >= MAX_ROUND_SCORE * 0.25) return 'まずまず'
  return '遠かった…'
})
</script>

<template>
  <main
    class="game"
    :class="[`game--${props.phase}`, { 'game--expanded': expanded }]"
  >
    <div class="game__stage">
      <!--
        読み込み中の動きは、パノラマの「下」に置く。パノラマは読み込み中だけ透明にして、表示できたら不透明に戻す。
        地図サービスの帰属表示を隠さないよう、パノラマと地図の「上」には何も重ねない。
      -->
      <div
        class="game__loader"
        aria-hidden="true"
      >
        <div class="game__loader-pin">
          <BrandMark :size="40" />
        </div>
        <span class="game__loader-ring" />
        <span class="game__loader-ring game__loader-ring--late" />
        <p class="game__loader-round">
          ROUND <strong>{{ upcomingRound }}</strong> / {{ props.rounds }}
        </p>
        <p class="game__loader-text">
          風景を探しています
        </p>
      </div>
      <div
        ref="panorama"
        class="game__panorama"
      />
      <!-- 左上は Google の表示（ロゴ・著作権は下、ズームは右下）と重ならない -->
      <button
        v-if="showExpand"
        class="game__expand"
        type="button"
        @click="expanded = !expanded"
      >
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          aria-hidden="true"
        >
          <path
            v-if="expanded"
            d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
          />
          <path
            v-else
            d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
          />
        </svg>
        {{ expanded ? '地図に戻る' : '風景を広げる' }}
      </button>
    </div>
    <aside class="game__side">
      <header
        v-if="props.phase !== 'final'"
        class="game__status"
      >
        <span class="game__round">
          ラウンド {{ props.roundNumber }} / {{ props.rounds }}
          <span
            class="game__dots"
            aria-hidden="true"
          >
            <span
              v-for="n in props.rounds"
              :key="n"
              class="game__dot"
              :class="{
                'game__dot--done': n < props.roundNumber || (n === props.roundNumber && props.phase === 'roundResult'),
                'game__dot--now': n === upcomingRound && props.phase !== 'roundResult',
              }"
            />
          </span>
        </span>
        <span class="game__status-end">
          <span>
            <span class="sr-only">合計 {{ formatScore(props.totalScore) }}点</span>
            <span aria-hidden="true">合計 <strong class="game__total">{{ formatScore(shownTotal) }}</strong>点</span>
          </span>
          <!-- 回答のボタンから離して置く（押し間違えてゲームが終わらないように） -->
          <button
            class="game__quit"
            type="button"
            @click="emit('quit')"
          >
            やめる
          </button>
        </span>
      </header>
      <div
        ref="map"
        class="game__map"
      />
      <!-- 最終結果では、地図とパノラマはそのまま残し（ふりかえりに使う）、この欄だけを結果に替える -->
      <section
        v-if="props.phase === 'final'"
        ref="final"
        class="game__panel game__panel--final"
      >
        <slot name="final" />
      </section>
      <section
        v-else
        class="game__panel"
        aria-live="polite"
      >
        <template v-if="props.phase === 'roundResult' && props.lastResult">
          <div class="game__result">
            <div>
              <p class="game__verdict">
                {{ verdict }}
              </p>
              <p class="game__distance">
                正解まで {{ formatDistance(props.lastResult.distanceMeters) }}
              </p>
            </div>
            <p class="game__score">
              <span class="sr-only">{{ formatScore(props.lastResult.score) }}点</span>
              <span aria-hidden="true">{{ formatScore(shownScore) }}<small>点</small></span>
            </p>
          </div>
          <div
            class="game__bar"
            aria-hidden="true"
          >
            <span :style="{ transform: `scaleX(${props.lastResult.score / MAX_ROUND_SCORE})` }" />
          </div>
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
            <span
              v-if="props.phase === 'loading'"
              class="game__spinner"
              aria-hidden="true"
            />
            {{ hint }}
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
      </section>
    </aside>
  </main>
</template>

<style scoped>
.game {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 22rem;
  height: 100dvh;
  background: var(--bg);
}

/* ---------- 風景 ---------- */

.game__stage {
  position: relative;
  min-height: 0;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 45%, #22342d 0%, #111a17 70%);
}

.game__panorama {
  position: absolute;
  inset: 0;
  /* Google の中の重なり順（z-index）をこの中に閉じ込めて、上に置くボタンが隠れないようにする */
  z-index: 0;
  transition: opacity 0.5s var(--ease-out);
}

/* 読み込み中は風景を透明にして、下の動きを見せる */
.game--loading .game__panorama {
  opacity: 0;
  transition-duration: 0.25s;
}

.game__loader {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  color: #e9efe9;
  --accent-text: #fff;
}

.game__loader-pin {
  animation: loader-hop 1.1s var(--ease-out) infinite;
}

.game__loader-ring {
  position: absolute;
  top: calc(50% - 1.7rem);
  left: calc(50% - 22px);
  width: 44px;
  height: 14px;
  border: 2px solid var(--accent);
  border-radius: 50%;
  opacity: 0;
  animation: loader-ring 2.2s ease-out infinite;
}

.game__loader-ring--late {
  animation-delay: 1.1s;
}

.game__loader-round {
  margin: 1.25rem 0 0;
  font-size: 0.8rem;
  letter-spacing: 0.2em;
  opacity: 0.8;
}

.game__loader-round strong {
  font-size: 2rem;
  letter-spacing: 0;
  opacity: 1;
}

.game__loader-text {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.7;
}

@keyframes loader-hop {
  0%,
  100% {
    transform: translateY(0);
  }
  40% {
    transform: translateY(-14px);
  }
}

@keyframes loader-ring {
  from {
    opacity: 0.8;
    transform: scale(0.6);
  }
  to {
    opacity: 0;
    transform: scale(3.2);
  }
}

/* 風景を広げるボタン。風景の上に置くので、どの風景の上でも読める色にする */
.game__expand {
  position: absolute;
  top: calc(0.6rem + env(safe-area-inset-top));
  left: calc(0.6rem + env(safe-area-inset-left));
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  padding: 0.45rem 0.8rem;
  border: 1px solid rgb(255 255 255 / 0.35);
  border-radius: 999px;
  color: #fff;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  background: rgb(10 14 12 / 0.6);
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.25);
  backdrop-filter: blur(4px);
  cursor: pointer;
  z-index: 1;
}

.game__expand svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* ---------- 右（下）の欄 ---------- */

.game__side {
  display: grid;
  grid-template-rows: auto minmax(12rem, 1fr) auto;
  min-height: 0;
  border-left: 1px solid var(--border);
  background: var(--surface);
}

.game__status {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1rem;
  color: var(--text-h);
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.game__round {
  display: inline-flex;
  gap: 0.5rem;
  align-items: center;
  font-weight: 600;
}

.game__dots {
  display: inline-flex;
  gap: 4px;
}

.game__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--border);
  transition:
    background-color 0.3s,
    transform 0.3s var(--ease-spring);
}

.game__dot--done {
  background: var(--forest);
}

.game__dot--now {
  background: var(--accent);
  transform: scale(1.35);
}

.game__total {
  font-weight: 800;
}

.game__status-end {
  display: inline-flex;
  gap: 0.6rem;
  align-items: center;
}

.game__quit {
  padding: 0.2rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--text);
  font: inherit;
  font-size: 0.8rem;
  background: transparent;
  cursor: pointer;
}

.game__quit:hover {
  border-color: var(--text);
}

.game__map {
  min-height: 0;
}

.game__panel {
  display: grid;
  gap: 0.5rem;
  /* 回答中と結果表示で高さが変わると地図が伸び縮みするので、結果表示（いちばん高い）に合わせて固定する。
     中身は下に寄せる（ボタンの位置が変わらないように） */
  align-content: end;
  min-height: 10.25rem;
  padding: 1rem;
  border-top: 1px solid var(--border);
  box-sizing: border-box;
}

.game__panel p {
  margin: 0;
}

.game__hint {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.game__spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--border);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.game__result {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  animation: result-pop 0.45s var(--ease-spring) both;
}

.game__verdict {
  color: var(--accent);
  font-weight: 800;
}

.game__score {
  color: var(--text-h);
  font-size: 1.9rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.game__score small {
  margin-left: 0.15rem;
  font-size: 0.9rem;
  font-weight: 600;
}

.game__bar {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--surface-2);
}

.game__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--forest), var(--accent));
  transform-origin: left;
  animation: bar-grow 0.8s var(--ease-out) both;
}

@keyframes bar-grow {
  from {
    transform: scaleX(0);
  }
}

@keyframes result-pop {
  from {
    opacity: 0;
    transform: scale(0.92);
  }
}

.game__distance {
  font-size: 0.85rem;
}

/* ---------- 最終結果（ふりかえり） ---------- */

/* PC：左に風景、右に地図と結果。結果の欄だけをスクロールする */
.game--final {
  grid-template-columns: minmax(0, 1fr) 26rem;
}

.game--final .game__side {
  grid-template-rows: minmax(14rem, 40%) minmax(0, 1fr);
}

.game__panel--final {
  display: block;
  min-height: 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

/* スマートフォン：上に風景、下に地図。回答ボタンまでスクロールせずに届くよう、全体を画面の高さに収める */
@media (max-width: 768px) {
  /* 地図を広く取る。下の欄はヒント（または結果）1行とボタンだけにする */
  .game {
    grid-template-columns: 1fr;
    grid-template-rows: 36dvh minmax(0, 1fr);
  }

  .game__side {
    grid-template-rows: auto minmax(0, 1fr) auto;
    border-left: 0;
  }

  .game__status {
    padding: 0.4rem 0.75rem;
    font-size: 0.9rem;
  }

  .game__panel {
    gap: 0.4rem;
    min-height: 0;
    /* iPhone の画面の下（ホームバー）にボタンがかからないようにする */
    padding: 0.6rem 0.75rem calc(0.6rem + env(safe-area-inset-bottom));
  }

  /* 結果を出しても欄の高さが変わらないよう（地図が伸び縮みしないよう）、結果の行とヒントの行を同じ高さにする */
  .game__hint,
  .game__result {
    height: 2.6rem;
  }

  .game__result {
    align-items: center;
  }

  .game__verdict,
  .game__distance {
    line-height: 1.3;
  }

  .game__panel .button {
    padding-block: 0.6rem;
  }

  .game__panel--final {
    padding: 0 0 env(safe-area-inset-bottom);
  }

  .game__score {
    font-size: 1.5rem;
  }

  /* 結果の点の伸びる帯は、スマートフォンでは出さない（行を増やさないため） */
  .game__bar {
    display: none;
  }

  /* 最終結果：風景と地図は画面の上に残し、下の結果だけをスクロールする（選んだラウンドがすぐ見えるように） */
  .game--final {
    grid-template-columns: 1fr;
    grid-template-rows: 30dvh minmax(0, 1fr);
  }

  .game--final .game__side {
    grid-template-rows: minmax(0, 0.7fr) minmax(0, 1.3fr);
  }

}

/* 風景を広げたとき：風景だけを画面いっぱいに（PC 向けの横並びでも、スマートフォン向けの縦並びでも） */
.game.game--expanded {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
}

.game--expanded .game__side {
  display: none;
}
</style>
