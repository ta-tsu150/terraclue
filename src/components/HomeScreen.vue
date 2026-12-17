<script setup lang="ts">
import { formatScore } from '../game/format'
import { formatResetTime } from '../game/playLimit'
import { MAX_ROUND_SCORE } from '../game/scoring'
import { computed } from 'vue'
import { regionLabel, type RegionChoice } from '../game/setup'
import BrandMark from './BrandMark.vue'
import RegionPicker from './RegionPicker.vue'
import TopoBackdrop from './TopoBackdrop.vue'

const props = defineProps<{
  /** 選べる出題地域。2つ以上あれば横スクロールで選べる */
  regions: readonly Pick<RegionChoice, 'id' | 'prefecture' | 'name' | 'theme'>[]
  regionId: string
  rounds: number
  isDemo: boolean
  /** 今日あと何ゲーム遊べるか。数えないとき（デモ版）は null */
  playsLeft: number | null
  dailyLimit: number | null
  /** 上限まで遊んだとき、次に遊べるようになる時刻 */
  playsResetAt?: Date | null
  /** 地図以外に使ったデータの出典 */
  credits: readonly string[]
  /** 「利用規約・クレジット」を出すか */
  showTerms?: boolean
}>()

const emit = defineEmits<{ start: []; terms: []; settings: []; 'update:regionId': [id: string] }>()

/**
 * 作者のほかの作品を並べたページ（ポートフォリオの Playground）。
 * 同じ ta-tsu150.github.io の中にあるので、パスだけで書く。
 * 「前のページへ戻る」にしないのは、共有リンクから直接来た人には戻る先がないから
 */
const MORE_WORKS_HREF = '/playground/'

const resetLabel = computed(() => (props.playsResetAt ? formatResetTime(props.playsResetAt, new Date()) : null))
const onlyRegion = computed(() => (props.regions.length === 1 ? props.regions[0]! : null))
</script>

<template>
  <main class="home">
    <TopoBackdrop />
    <!-- 設定（プレイ画面の配置）と遊び方 -->
    <button
      class="home__settings"
      type="button"
      aria-label="設定と遊び方"
      title="設定と遊び方"
      @click="emit('settings')"
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="3"
        />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
      </svg>
    </button>
    <div class="home__inner">
      <div class="home__brand">
        <BrandMark :size="44" />
        <h1 class="home__title">
          TerraClue
        </h1>
      </div>
      <p class="home__lead">
        風景を見て、その場所を地図で当てる。<br>
        地元の土地勘、ためしてみよう。
      </p>

      <RegionPicker
        v-if="!onlyRegion"
        :regions="props.regions"
        :model-value="props.regionId"
        @update:model-value="emit('update:regionId', $event)"
      />
      <p
        v-else
        class="home__region"
      >
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          aria-hidden="true"
        >
          <path
            d="M12 22s-7-7.6-7-13a7 7 0 0 1 14 0c0 5.4-7 13-7 13Zm0-10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
            fill="currentColor"
          />
        </svg>
        <span class="sr-only">地域</span>
        {{ regionLabel(onlyRegion) }}
      </p>

      <dl class="home__rules">
        <div>
          <dt>ラウンド</dt>
          <dd>{{ props.rounds }}回</dd>
        </div>
        <div>
          <dt>満点</dt>
          <dd>{{ formatScore(MAX_ROUND_SCORE * props.rounds) }}点</dd>
        </div>
        <div>
          <dt>近いほど</dt>
          <dd>高得点</dd>
        </div>
      </dl>

      <p
        v-if="props.isDemo"
        class="home__notice"
      >
        いまはデモ表示です。風景の代わりに色の板が出ます。地図の方眼のどこかが正解です。
      </p>
      <div
        v-if="props.playsLeft === 0"
        class="home__notice home__limit"
        role="status"
      >
        <p class="home__limit-title">
          今日はここまで！
        </p>
        <p>
          今日の {{ props.dailyLimit }} ゲームを遊びきりました。これ以上遊ぶと、地図の代金を開発者が払うことになっちゃうので、今日はこのへんで。
        </p>
        <p v-if="resetLabel">
          <strong>{{ resetLabel }}</strong> から、また遊べます。
        </p>
      </div>

      <button
        class="button button--primary button--large"
        type="button"
        :disabled="props.playsLeft === 0"
        @click="emit('start')"
      >
        はじめる
      </button>
      <p
        v-if="props.playsLeft !== null && props.playsLeft > 0"
        class="home__plays"
      >
        今日はあと {{ props.playsLeft }} ゲーム遊べます
      </p>
    </div>
    <footer class="home__credits">
      <p
        v-for="credit in props.credits"
        :key="credit"
      >
        {{ credit }}
      </p>
      <!-- ゲームの途中で押して抜けないよう、ほかの作品へのリンクはホームにだけ置く -->
      <nav
        class="home__links"
        aria-label="このアプリの外へのリンク"
      >
        <button
          v-if="props.showTerms"
          class="home__link"
          type="button"
          @click="emit('terms')"
        >
          利用規約・クレジット
        </button>
        <span
          v-if="props.showTerms"
          class="home__sep"
          aria-hidden="true"
        >·</span>
        <a
          class="home__link"
          :href="MORE_WORKS_HREF"
        >ほかの作品も見る</a>
      </nav>
    </footer>
  </main>
</template>

<style scoped>
.home {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 100dvh;
  overflow: hidden;
}

.home__settings {
  position: absolute;
  top: calc(0.75rem + env(safe-area-inset-top));
  right: calc(0.75rem + env(safe-area-inset-right));
  z-index: 1;
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 50%;
  color: var(--text-h);
  background: color-mix(in srgb, var(--surface) 80%, transparent);
  backdrop-filter: blur(4px);
  cursor: pointer;
  transition:
    border-color 0.2s,
    transform 0.4s var(--ease-out);
}

.home__settings svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.home__settings:hover {
  border-color: var(--accent);
  transform: rotate(45deg);
}

.home__settings:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .home__settings:hover {
    transform: none;
  }
}

.home__inner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: 1.25rem;
  width: min(100%, 30rem);
  padding: 3rem 1.5rem;
  box-sizing: border-box;
  text-align: center;
}

/* 中身を順に下から出す */
.home__inner > * {
  animation: home-rise 0.6s var(--ease-out) both;
}

.home__inner > :nth-child(2) {
  animation-delay: 0.06s;
}

.home__inner > :nth-child(3) {
  animation-delay: 0.12s;
}

.home__inner > :nth-child(4) {
  animation-delay: 0.18s;
}

.home__inner > :nth-child(n + 5) {
  animation-delay: 0.24s;
}

@keyframes home-rise {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.home__brand {
  display: flex;
  gap: 0.6rem;
  align-items: center;
}

.home__brand :deep(.brand-mark) {
  animation: home-bob 3.5s ease-in-out infinite;
}

@keyframes home-bob {
  50% {
    transform: translateY(-5px);
  }
}

.home__title {
  margin: 0;
  font-size: clamp(2.6rem, 11vw, 3.4rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
}

.home__lead {
  margin: 0;
  color: var(--text);
}

.home__region {
  display: inline-flex;
  gap: 0.4rem;
  align-items: center;
  margin: 0;
  padding: 0.4rem 1rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--text-h);
  font-weight: 600;
  background: color-mix(in srgb, var(--surface) 85%, transparent);
  backdrop-filter: blur(4px);
}

.home__region svg {
  color: var(--accent);
}

.home__rules {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
  width: 100%;
  margin: 0;
}

.home__rules div {
  padding: 0.7rem 0.5rem;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--surface) 85%, transparent);
  backdrop-filter: blur(4px);
}

.home__rules dt {
  font-size: 0.75rem;
}

.home__rules dd {
  margin: 0;
  color: var(--text-h);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.home__plays {
  margin: -0.5rem 0 0;
  font-size: 0.85rem;
}

.home__credits {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 0.5rem;
  font-size: 0.7rem;
  text-align: center;
  opacity: 0.8;
}

.home__credits p {
  margin: 0;
}

.home__links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  margin-top: 0.15rem;
}
.home__link {
  padding: 0.35rem 0.5rem;
  border: 0;
  color: inherit;
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  background: none;
  cursor: pointer;
}

.home__notice {
  margin: 0;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  font-size: 0.9rem;
  background: color-mix(in srgb, var(--surface) 90%, transparent);
}

.home__limit {
  display: grid;
  gap: 0.35rem;
}

.home__limit p {
  margin: 0;
}

.home__limit-title {
  color: var(--text-h);
  font-size: 1.05rem;
  font-weight: 800;
}

.home__limit strong {
  color: var(--accent);
  white-space: nowrap;
}
</style>
