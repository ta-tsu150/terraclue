<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import BrandMark from './components/BrandMark.vue'
import GameScreen from './components/GameScreen.vue'
import HomeScreen from './components/HomeScreen.vue'
import IntroOverlay from './components/IntroOverlay.vue'
import ResultPanel from './components/ResultPanel.vue'
import SettingsDialog from './components/SettingsDialog.vue'
import TermsDialog from './components/TermsDialog.vue'
import { useGame } from './composables/useGame'
import { useRegionTheme } from './composables/useRegionTheme'
import { memoryDisplaySettingsStore, type DisplaySettings, type DisplaySettingsStore, type WideLayout } from './game/displaySettings'
import type { PlayLimit } from './game/playLimit'
import type { RegionChoice } from './game/setup'
import type { TermsConsent } from './game/termsConsent'

const props = defineProps<{
  /** ホームで選べる出題地域（1つ以上）。地図サービス・地点・採点を地域ごとに持つ */
  regions: readonly RegionChoice[]
  /** 最初に選ばれている地域。省略すると先頭 */
  initialRegionId?: string
  isDemo: boolean
  /** 1ゲームのラウンド数。省略すると5 */
  rounds?: number
  /** 1日に遊べるゲーム数の上限。課金のないデモ版では渡さない */
  playLimit?: PlayLimit | null
  /**
   * 利用規約への同意。渡すと、初めてホームを開いたときに説明を出して、同意するまで遊べない
   * （Google マップを使う版で渡す。Google を使わないデモ版では渡さない）
   */
  termsConsent?: TermsConsent | null
  /** 地図以外に使ったデータの出典（ホームに出す） */
  credits?: readonly string[]
  /** プレイ画面の配置の設定の保存先。省略すると、開いている間だけ覚える */
  displaySettings?: DisplaySettingsStore
  /** 最初の演出を出すか（main.ts が決める） */
  showIntro?: boolean
  /** 各ラウンドの読み込み画面を、少なくとも見せる時間（ms） */
  roundIntroMs?: number
}>()

// 演出の幕が上がり始めたら画面を出す（ホームの動きが、幕の下から見えるように）
const introVisible = ref(props.showIntro ?? false)
const screensVisible = ref(!introVisible.value)

const selectedRegionId = ref(
  props.regions.some((region) => region.id === props.initialRegionId) ? props.initialRegionId! : props.regions[0]!.id,
)
const selectedRegion = computed(
  () => props.regions.find((region) => region.id === selectedRegionId.value) ?? props.regions[0]!,
)

// 地域を選ぶと、ページ全体のテーマの色が変わる
useRegionTheme(computed(() => selectedRegion.value.theme))

// ゲームを始めるたびに、そのとき選ばれている地域の地図サービス・地点・採点を使う。
// 地域を選べるのはホームだけなので、ゲームの途中で地域は変わらない
const game = useGame(() => selectedRegion.value, {
  playLimit: props.playLimit,
  roundIntroMs: props.roundIntroMs,
  rounds: props.rounds,
})
const {
  phase,
  playsLeft,
  playsResetAt,
  roundNumber,
  hasGuess,
  lastResult,
  totalScore,
  isLastRound,
  results,
  errorMessage,
  gameId,
  reviewIndex,
  reviewOverview,
} = game

onBeforeUnmount(() => game.dispose())

// 利用規約。同意するまでは、説明を閉じられず、ゲームも始められない（Google の読み込みは、はじめるを押してから）
const termsAccepted = ref(props.termsConsent ? props.termsConsent.accepted() : true)
const termsMode = ref<'consent' | 'info' | null>(termsAccepted.value ? null : 'consent')

function acceptTerms(): void {
  props.termsConsent?.accept()
  termsAccepted.value = true
  termsMode.value = null
}

// プレイ画面の配置（ホームの歯車、PC ではプレイ中のボタンでも変える）。変えたらすぐ保存する
const displayStore = props.displaySettings ?? memoryDisplaySettingsStore()
const display = ref<DisplaySettings>(displayStore.load())
watch(display, (settings) => displayStore.save(settings))
const settingsOpen = ref(false)

function setWideLayout(layout: WideLayout): void {
  display.value = { ...display.value, wideLayout: layout }
}

function start(): void {
  if (!termsAccepted.value) {
    termsMode.value = 'consent'
    return
  }
  game.requestStart()
}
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
      v-model:region-id="selectedRegionId"
      :regions="props.regions"
      :rounds="game.rounds"
      :is-demo="props.isDemo"
      :plays-left="playsLeft"
      :daily-limit="game.dailyLimit"
      :plays-reset-at="playsResetAt"
      :credits="props.credits ?? []"
      :show-terms="!!props.termsConsent"
      @start="start"
      @terms="termsMode = 'info'"
      @settings="settingsOpen = true"
    />
    <!--
      最終結果もゲームの画面の中に出す（地図とパノラマを残して、ふりかえりに使うため）。
      ゲームごとに key を変えて作り直す（もう一度遊ぶとき、新しい地図の要素で始める）
    -->
    <GameScreen
      v-else-if="phase === 'loading' || phase === 'guessing' || phase === 'roundResult' || phase === 'final'"
      :key="gameId"
      :phase="phase"
      :round-number="roundNumber"
      :rounds="game.rounds"
      :has-guess="hasGuess"
      :last-result="lastResult"
      :total-score="totalScore"
      :is-last-round="isLastRound"
      :phone-layout="display.phoneLayout"
      :wide-layout="display.wideLayout"
      :counts-plays="game.dailyLimit !== null"
      @update:wide-layout="setWideLayout"
      @ready="game.begin"
      @confirm="game.confirm"
      @next="game.next"
      @quit="game.backHome"
    >
      <template #final>
        <ResultPanel
          :results="results"
          :rounds="game.rounds"
          :total-score="totalScore"
          :region="selectedRegion"
          :review-index="reviewIndex"
          :review-overview="reviewOverview"
          :plays-left="playsLeft"
          :daily-limit="game.dailyLimit"
          :plays-reset-at="playsResetAt"
          @select="game.selectReview"
          @overview="game.showReviewOverview"
          @replay="start"
          @home="game.backHome"
        />
      </template>
    </GameScreen>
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
  <!-- 最初の演出が終わって、ホームが出てから見せる -->
  <TermsDialog
    v-if="termsMode && !introVisible && screensVisible && phase === 'home'"
    :mode="termsMode"
    @accept="acceptTerms"
    @close="termsMode = null"
  />
  <SettingsDialog
    v-if="settingsOpen && screensVisible && phase === 'home'"
    v-model:settings="display"
    :rounds="game.rounds"
    :daily-limit="game.dailyLimit"
    @close="settingsOpen = false"
  />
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
