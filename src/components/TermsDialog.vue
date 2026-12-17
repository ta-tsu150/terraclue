<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'

/**
 * はじめる前に読んでもらう説明（利用規約）とクレジット。
 *
 * - mode 'consent'：初めて開いたとき。「同意する」でしか閉じない（Esc や外側のクリックでは閉じない）。
 * - mode 'info'：ホームの「利用規約・クレジット」から読み返すとき。ふつうに閉じられる。
 *
 * Google の決まり（Maps Platform 利用規約 3.2.2(a)）で、利用者に伝える必要があること：
 *   Google マップの機能とコンテンツを使っていること、
 *   Google マップ/Google Earth 追加利用規約と Google プライバシーポリシーが適用されること（URL は Google の指定どおり）。
 * 内容を変えたら termsConsent.ts の TERMS_VERSION を上げる。
 */
const props = defineProps<{
  mode: 'consent' | 'info'
}>()

const emit = defineEmits<{ accept: []; close: [] }>()

const dialog = useTemplateRef<HTMLDialogElement>('dialog')

onMounted(() => {
  const element = dialog.value
  if (element && typeof element.showModal === 'function') element.showModal()
  else element?.setAttribute('open', '')
})

// 同意したか（同意して閉じるときに、もう一度開き直さないため）
let accepted = false

function onCancel(event: Event): void {
  // 同意を求めているときは、Esc で閉じない
  if (props.mode === 'consent') event.preventDefault()
}

/**
 * 閉じたとき。同意を求めているのに閉じてしまったら、開き直す。
 * Chrome は、ページを操作する前に開いたダイアログだと Esc の取り消し（preventDefault）を無視して閉じてしまうため。
 */
function onClose(): void {
  if (props.mode === 'info') {
    emit('close')
    return
  }
  const element = dialog.value
  if (!accepted && element && !element.open && typeof element.showModal === 'function') element.showModal()
}

function onBackdrop(): void {
  if (props.mode === 'info') close()
}

function accept(): void {
  accepted = true
  dialog.value?.close?.()
  emit('accept')
}

function close(): void {
  dialog.value?.close?.()
  emit('close')
}
</script>

<template>
  <dialog
    ref="dialog"
    class="terms"
    aria-labelledby="terms-title"
    :closedby="props.mode === 'consent' ? 'none' : 'any'"
    @cancel="onCancel"
    @close="onClose"
    @click.self="onBackdrop"
  >
    <div class="terms__frame">
      <header class="terms__head">
        <h2
          id="terms-title"
          class="terms__title"
        >
          {{ props.mode === 'consent' ? 'はじめる前に' : '利用規約とクレジット' }}
        </h2>
        <p
          v-if="props.mode === 'consent'"
          class="terms__lead"
        >
          遊ぶ前に、次のことを確認してね。
        </p>
      </header>

      <div class="terms__body">
        <section>
          <h3>このゲームについて</h3>
          <p>
            TerraClue は、個人が趣味で作った無料のゲームです。Google やほかの会社が提供・公認しているものではありません。
          </p>
        </section>

        <section>
          <h3>Google マップを使っています</h3>
          <p>
            地図と風景（ストリートビュー）には、Google マップの機能とコンテンツを使っています。
            それらの利用には、次の Google の規約が適用されます。
          </p>
          <ul>
            <li>
              <a
                href="https://maps.google.com/help/terms_maps/"
                target="_blank"
                rel="noopener noreferrer"
              >Google マップ / Google Earth 追加利用規約</a>
            </li>
            <li>
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
              >Google プライバシーポリシー</a>
            </li>
          </ul>
          <p>
            地図と風景を表示するとき、Google はお使いの端末から IP アドレスなどの情報を受け取ります。
            その扱いは Google プライバシーポリシーのとおりです。
          </p>
        </section>

        <section>
          <h3>このゲームが扱う情報</h3>
          <ul>
            <li>作者のサーバーはなく、遊んだ記録やスコアをどこかへ送ることはありません。</li>
            <li>ブラウザに残すのは、今日遊んだ回数（1日に遊べる回数の上限のため）、この説明に同意したこと、プレイ画面の配置の設定だけです。</li>
            <li>端末の位置情報（GPS）は使いません。</li>
            <li>結果カードは端末の中で作ります。カードに風景の写真と正解の場所は入りません。</li>
          </ul>
        </section>

        <section>
          <h3>ご注意</h3>
          <ul>
            <li>風景や地図は、いまの現地の様子と違うことがあります。</li>
            <li>歩きながらや運転しながらは遊ばないでください。出題された場所へ行くときは、周りの人の迷惑にならないようにしてください。</li>
            <li>このゲームは、予告なく内容を変えたり、公開をやめたりすることがあります。</li>
          </ul>
        </section>

        <section>
          <h3>データの出典</h3>
          <p>
            市町の境界：©
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >OpenStreetMap</a>
            contributors（ODbL）
          </p>
        </section>
      </div>

      <footer class="terms__actions">
        <template v-if="props.mode === 'consent'">
          <button
            class="button button--primary"
            type="button"
            @click="accept"
          >
            同意する
          </button>
          <p class="terms__note">
            同意しない場合は、このページを閉じてください。
          </p>
        </template>
        <button
          v-else
          class="button button--primary"
          type="button"
          @click="close"
        >
          閉じる
        </button>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.terms {
  width: min(32rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 20px;
  color: var(--text);
  background: var(--surface);
  box-shadow: var(--shadow);
}

.terms[open] {
  animation: terms-in 0.35s var(--ease-out) both;
}

.terms::backdrop {
  background: rgb(10 14 12 / 0.55);
}

/* 見出しとボタンは動かさず、間の本文だけをスクロールする（スマートフォンでもボタンが見えるように） */
.terms__frame {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  max-height: calc(100dvh - 2rem);
}

.terms__head {
  padding: 1.1rem 1.25rem 0.5rem;
  border-top: 6px solid var(--accent);
}

.terms__title {
  margin: 0;
  color: var(--text-h);
  font-size: 1.2rem;
}

.terms__lead {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
}

.terms__body {
  overflow-y: auto;
  padding: 0.25rem 1.25rem 1rem;
  font-size: 0.88rem;
  line-height: 1.65;
  overscroll-behavior: contain;
}

.terms__body section + section {
  margin-top: 0.9rem;
}

.terms__body h3 {
  margin: 0 0 0.25rem;
  color: var(--text-h);
  font-size: 0.95rem;
}

.terms__body p,
.terms__body ul {
  margin: 0.25rem 0 0;
}

.terms__body ul {
  padding-left: 1.2rem;
}

.terms__body a {
  color: var(--accent);
  font-weight: 600;
}

.terms__actions {
  display: grid;
  justify-items: center;
  gap: 0.4rem;
  padding: 0.75rem 1.25rem calc(0.9rem + env(safe-area-inset-bottom));
  border-top: 1px solid var(--border);
}

.terms__actions .button {
  width: min(100%, 18rem);
}

.terms__note {
  margin: 0;
  font-size: 0.78rem;
  opacity: 0.8;
}

@keyframes terms-in {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
}

@media (prefers-reduced-motion: reduce) {
  .terms[open] {
    animation: none;
  }
}
</style>
