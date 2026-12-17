<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'

/**
 * プレイ中に「やめる」を押したときの確認。押し間違いで、遊んでいたゲームが消えないように。
 * 「続ける」がいつもの答え（最初にフォーカスし、Esc・外側のクリックでも続ける）。
 */
const props = defineProps<{
  /** 1日の回数を数えているか（数えているなら、やめても回数は戻らないと伝える） */
  countsPlays: boolean
}>()

const emit = defineEmits<{ quit: []; resume: [] }>()

const dialog = useTemplateRef<HTMLDialogElement>('dialog')

onMounted(() => {
  const element = dialog.value
  if (element && typeof element.showModal === 'function') element.showModal()
  else element?.setAttribute('open', '')
})

// ボタンで閉じたあとに来る close で、もう一度知らせないように
let answered = false

function answer(kind: 'quit' | 'resume'): void {
  if (answered) return
  answered = true
  dialog.value?.close?.()
  if (kind === 'quit') emit('quit')
  else emit('resume')
}

/** Esc などで閉じたときは「続ける」 */
function onClose(): void {
  answer('resume')
}
</script>

<template>
  <dialog
    ref="dialog"
    class="quit"
    aria-labelledby="quit-title"
    aria-describedby="quit-text"
    closedby="any"
    @close="onClose"
    @click.self="answer('resume')"
  >
    <h2
      id="quit-title"
      class="quit__title"
    >
      ゲームをやめる？
    </h2>
    <p
      id="quit-text"
      class="quit__text"
    >
      ここまでの点数は残りません。<template v-if="props.countsPlays">
        <br>このゲームも、今日遊んだ 1 ゲームに数えます。
      </template>
    </p>
    <div class="quit__actions">
      <button
        class="button button--primary"
        type="button"
        autofocus
        @click="answer('resume')"
      >
        続ける
      </button>
      <button
        class="button"
        type="button"
        @click="answer('quit')"
      >
        やめてホームへ
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.quit {
  /* 余白を幅に含める（含めないと、スマートフォンで画面からはみ出す） */
  box-sizing: border-box;
  width: min(22rem, calc(100vw - 2rem));
  padding: 1.25rem 1.25rem calc(1.1rem + env(safe-area-inset-bottom));
  border: 1px solid var(--border);
  border-top: 6px solid var(--accent);
  border-radius: 20px;
  color: var(--text);
  text-align: center;
  background: var(--surface);
  box-shadow: var(--shadow);
}

.quit[open] {
  animation: quit-in 0.25s var(--ease-out) both;
}

.quit::backdrop {
  background: rgb(10 14 12 / 0.55);
}

.quit__title {
  margin: 0;
  color: var(--text-h);
  font-size: 1.15rem;
}

.quit__text {
  margin: 0.5rem 0 0;
  font-size: 0.88rem;
  line-height: 1.65;
}

.quit__actions {
  display: grid;
  gap: 0.5rem;
  margin-top: 1.1rem;
}

@keyframes quit-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
}

@media (prefers-reduced-motion: reduce) {
  .quit[open] {
    animation: none;
  }
}
</style>
