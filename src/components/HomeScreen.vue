<script setup lang="ts">
import { formatScore } from '../game/format'
import { MAX_ROUND_SCORE } from '../game/scoring'

const props = defineProps<{
  regionName: string
  rounds: number
  isDemo: boolean
  /** 今日あと何ゲーム遊べるか。数えないとき（デモ版）は null */
  playsLeft: number | null
  dailyLimit: number | null
}>()

const emit = defineEmits<{ start: [] }>()
</script>

<template>
  <main class="home">
    <h1 class="home__title">
      TerraClue
    </h1>
    <p class="home__lead">
      風景を見て、その場所を地図で当てるゲーム。
    </p>
    <dl class="home__rules">
      <div>
        <dt>地域</dt>
        <dd>{{ props.regionName }}</dd>
      </div>
      <div>
        <dt>ラウンド</dt>
        <dd>{{ props.rounds }}回（最大 {{ formatScore(MAX_ROUND_SCORE * props.rounds) }}点）</dd>
      </div>
    </dl>
    <p
      v-if="props.isDemo"
      class="home__notice"
    >
      いまはデモ表示です。風景の代わりに色の板が出ます。地図の方眼のどこかが正解です。
    </p>
    <p
      v-if="props.playsLeft === 0"
      class="home__notice"
      role="status"
    >
      今日の分（1日 {{ props.dailyLimit }} ゲーム）は遊び終わりました。<br>
      日本時間の 17:00（夏の間は 16:00）を過ぎると、また遊べます。
    </p>
    <p
      v-else-if="props.playsLeft !== null"
      class="home__plays"
    >
      今日はあと {{ props.playsLeft }} ゲーム遊べます
    </p>
    <button
      class="button button--primary"
      type="button"
      :disabled="props.playsLeft === 0"
      @click="emit('start')"
    >
      はじめる
    </button>
  </main>
</template>

<style scoped>
.home {
  display: grid;
  justify-items: center;
  gap: 1.25rem;
  max-width: 32rem;
  margin: 0 auto;
  padding: 4rem 1.5rem;
  text-align: center;
}

.home__title {
  margin: 0;
  font-size: 2.75rem;
  letter-spacing: -0.02em;
}

.home__lead {
  margin: 0;
}

.home__rules {
  display: grid;
  gap: 0.5rem;
  margin: 0;
}

.home__rules div {
  display: flex;
  gap: 1rem;
  justify-content: center;
}

.home__rules dt {
  color: var(--text);
}

.home__rules dd {
  margin: 0;
  color: var(--text-h);
}

.home__plays {
  margin: 0;
  font-size: 0.9rem;
}

.home__notice {
  margin: 0;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 0.9rem;
}
</style>
