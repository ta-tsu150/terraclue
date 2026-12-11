<script setup lang="ts">
import { formatScore } from '../game/format'
import { MAX_ROUND_SCORE } from '../game/scoring'

const props = defineProps<{
  regionName: string
  rounds: number
  isDemo: boolean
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
    <button
      class="button button--primary"
      type="button"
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

.home__notice {
  margin: 0;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 0.9rem;
}
</style>
