<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { rankFor } from '../game/rank'
import { cardFileName, renderResultCard, type ResultCardData } from '../game/resultCard'
import { MAX_ROUND_SCORE } from '../game/scoring'
import type { RoundResult } from '../game/session'
import { regionLabel, type RegionChoice } from '../game/setup'

/**
 * 結果カード（画像）を作って見せる。スマートフォンでは共有メニューから送れて、どこでも画像として保存できる。
 * カードに入れるものは resultCard.ts を参照（ストリートビューの写真と正解の位置は入れない）。
 */
const props = defineProps<{
  results: readonly RoundResult[]
  rounds: number
  totalScore: number
  region: RegionChoice
}>()

const emit = defineEmits<{ close: [] }>()

const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const playedOn = new Date()
const fileName = cardFileName(playedOn)
const state = ref<'rendering' | 'ready' | 'error'>('rendering')
const imageUrl = ref('')
const message = ref('')
let file: File | null = null

const data = computed<ResultCardData>(() => {
  const maxScore = MAX_ROUND_SCORE * props.rounds
  return {
    regionLabel: regionLabel(props.region),
    color: props.region.theme?.light ?? '#e0562a',
    outline: props.region.outline,
    rank: rankFor(props.totalScore, maxScore),
    totalScore: props.totalScore,
    maxScore,
    rounds: props.results.map(({ distanceMeters, score }) => ({ distanceMeters, score })),
    playedOn,
    siteLabel: `${window.location.host}${import.meta.env.BASE_URL}`.replace(/\/$/, ''),
  }
})

/** 共有メニュー（Web Share）でファイルを送れる端末か */
const canShare = ref(false)

onMounted(async () => {
  const element = dialog.value
  // 開いている間は、後ろの画面を操作できないようにする（showModal がない古いブラウザでは、ふつうに開く）
  if (element && typeof element.showModal === 'function') element.showModal()
  else element?.setAttribute('open', '')
  try {
    const blob = await renderResultCard(data.value)
    file = new File([blob], fileName, { type: 'image/png' })
    imageUrl.value = URL.createObjectURL(blob)
    canShare.value = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
    state.value = 'ready'
  } catch (error) {
    message.value = error instanceof Error ? error.message : String(error)
    state.value = 'error'
  }
})

onBeforeUnmount(() => {
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
})

async function share(): Promise<void> {
  if (!file) return
  message.value = ''
  try {
    await navigator.share({ files: [file], title: 'TerraClue の結果' })
  } catch (error) {
    // 共有メニューを閉じただけ（AbortError）なら何も言わない
    if (error instanceof DOMException && error.name === 'AbortError') return
    message.value = '共有できませんでした。画像を保存してから送ってください'
  }
}

function close(): void {
  dialog.value?.close?.()
  emit('close')
}
</script>

<template>
  <dialog
    ref="dialog"
    class="card-dialog"
    aria-labelledby="card-dialog-title"
    @close="emit('close')"
    @click.self="close"
  >
    <div class="card-dialog__body">
      <h2
        id="card-dialog-title"
        class="card-dialog__title"
      >
        結果カード
      </h2>
      <div class="card-dialog__preview">
        <img
          v-if="state === 'ready'"
          :src="imageUrl"
          :alt="`TerraClue の結果カード：${data.regionLabel}、${data.rank.title}、${data.totalScore}点`"
        >
        <p
          v-else-if="state === 'rendering'"
          class="card-dialog__status"
        >
          カードを作っています…
        </p>
        <p
          v-else
          class="card-dialog__status"
          role="alert"
        >
          {{ message }}
        </p>
      </div>
      <p class="card-dialog__note">
        写真と正解の場所は、カードに入りません。
      </p>
      <div class="card-dialog__actions">
        <button
          v-if="state === 'ready' && canShare"
          class="button button--primary"
          type="button"
          @click="share"
        >
          共有する
        </button>
        <a
          v-if="state === 'ready'"
          class="button"
          :class="{ 'button--primary': !canShare }"
          :href="imageUrl"
          :download="fileName"
        >
          画像を保存
        </a>
        <button
          class="button button--quiet"
          type="button"
          @click="close"
        >
          閉じる
        </button>
      </div>
      <p
        v-if="state === 'ready' && message"
        class="card-dialog__status"
        role="alert"
      >
        {{ message }}
      </p>
    </div>
  </dialog>
</template>

<style scoped>
.card-dialog {
  width: min(28rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 20px;
  color: var(--text);
  background: var(--surface);
  box-shadow: var(--shadow);
}

.card-dialog::backdrop {
  background: rgb(10 14 12 / 0.55);
}

.card-dialog__body {
  display: grid;
  gap: 0.75rem;
  padding: 1rem;
}

.card-dialog__title {
  margin: 0;
  color: var(--text-h);
  font-size: 1rem;
}

.card-dialog__preview {
  display: grid;
  place-items: center;
  /* カードは 4:5。作っている間も同じ大きさを取っておく */
  aspect-ratio: 4 / 5;
  max-height: 60dvh;
  overflow: hidden;
  border-radius: 12px;
  background: var(--surface-2);
}

.card-dialog__preview img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.card-dialog__status,
.card-dialog__note {
  margin: 0;
  font-size: 0.85rem;
  text-align: center;
}

.card-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
}

.card-dialog__actions a {
  text-decoration: none;
}
</style>
