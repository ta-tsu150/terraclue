<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { NARROW_QUERY, useMediaQuery } from '../composables/useMediaQuery'
import type { DisplaySettings, PhoneLayout, WideLayout } from '../game/displaySettings'
import { formatScore } from '../game/format'
import { MAX_ROUND_SCORE } from '../game/scoring'

/**
 * ホームの歯車から開く「設定」と「遊び方」。
 * 設定は選んだらすぐ使う（保存のボタンはない）。Esc・外側のクリック・閉じるで閉じる。
 */
const props = defineProps<{
  settings: DisplaySettings
  rounds: number
  /** 1日に遊べるゲーム数。数えないとき（デモ版）は null */
  dailyLimit: number | null
}>()

const emit = defineEmits<{ 'update:settings': [settings: DisplaySettings]; close: [] }>()

type Tab = 'settings' | 'howto'
const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'settings', label: '設定' },
  { id: 'howto', label: '遊び方' },
]
const tab = ref<Tab>('settings')

// 今の画面の幅で使うほうの配置だけを見せる（スマートフォンでは PC の設定は出さない）
const narrow = useMediaQuery(NARROW_QUERY)

const PHONE_OPTIONS: readonly { value: PhoneLayout; label: string; note: string }[] = [
  { value: 'standard', label: '標準', note: '上に風景、下に地図。両方を見ながら遊べます。' },
  { value: 'switch', label: '切り替え', note: '風景と地図を、画面いっぱいに切り替えて見ます。地図を広く使えます。' },
]
const WIDE_OPTIONS: readonly { value: WideLayout; label: string; note: string }[] = [
  { value: 'panorama', label: '風景を大きく', note: '左に大きく風景、右に地図。' },
  { value: 'map', label: '地図を大きく', note: '左に大きく地図、右に風景。' },
]

function setPhone(value: PhoneLayout): void {
  emit('update:settings', { ...props.settings, phoneLayout: value })
}

function setWide(value: WideLayout): void {
  emit('update:settings', { ...props.settings, wideLayout: value })
}

const dialog = useTemplateRef<HTMLDialogElement>('dialog')

onMounted(() => {
  const element = dialog.value
  if (element && typeof element.showModal === 'function') element.showModal()
  else element?.setAttribute('open', '')
})

function close(): void {
  dialog.value?.close?.()
  emit('close')
}

/** タブは左右の矢印キーでも移れるようにする */
const tabButtons = useTemplateRef<HTMLButtonElement[]>('tabButtons')
function onTabKey(event: KeyboardEvent): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const index = TABS.findIndex((item) => item.id === tab.value)
  const next = (index + (event.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length
  tab.value = TABS[next]!.id
  tabButtons.value?.[next]?.focus()
}
</script>

<template>
  <dialog
    ref="dialog"
    class="settings"
    aria-labelledby="settings-title"
    closedby="any"
    @close="emit('close')"
    @click.self="close"
  >
    <div class="settings__frame">
      <header class="settings__head">
        <h2
          id="settings-title"
          class="sr-only"
        >
          設定と遊び方
        </h2>
        <div
          class="settings__tabs"
          role="tablist"
          aria-label="設定と遊び方"
          @keydown="onTabKey"
        >
          <button
            v-for="item in TABS"
            :id="`settings-tab-${item.id}`"
            ref="tabButtons"
            :key="item.id"
            class="settings__tab"
            type="button"
            role="tab"
            :aria-selected="tab === item.id"
            :aria-controls="`settings-panel-${item.id}`"
            :tabindex="tab === item.id ? 0 : -1"
            @click="tab = item.id"
          >
            {{ item.label }}
          </button>
        </div>
      </header>

      <div
        v-if="tab === 'settings'"
        id="settings-panel-settings"
        class="settings__body"
        role="tabpanel"
        aria-labelledby="settings-tab-settings"
      >
        <fieldset
          v-if="narrow"
          class="settings__group"
        >
          <legend>プレイ画面の配置</legend>
          <label
            v-for="option in PHONE_OPTIONS"
            :key="option.value"
            class="settings__option"
          >
            <input
              type="radio"
              name="phone-layout"
              :value="option.value"
              :checked="props.settings.phoneLayout === option.value"
              @change="setPhone(option.value)"
            >
            <!-- 配置の小さな図。緑が風景、ベージュが地図 -->
            <svg
              class="settings__figure"
              viewBox="0 0 40 64"
              aria-hidden="true"
            >
              <template v-if="option.value === 'standard'">
                <rect
                  x="1"
                  y="1"
                  width="38"
                  height="22"
                  rx="3"
                  class="fig-pano"
                />
                <rect
                  x="1"
                  y="25"
                  width="38"
                  height="38"
                  rx="3"
                  class="fig-map"
                />
              </template>
              <template v-else>
                <rect
                  x="1"
                  y="1"
                  width="38"
                  height="62"
                  rx="3"
                  class="fig-pano"
                />
                <rect
                  x="20"
                  y="30"
                  width="17"
                  height="31"
                  rx="2"
                  class="fig-map fig-map--back"
                />
                <path
                  d="M24 22h11m-3-3 3 3-3 3"
                  class="fig-arrow"
                />
              </template>
            </svg>
            <span class="settings__text">
              <strong>{{ option.label }}</strong>
              <span>{{ option.note }}</span>
            </span>
          </label>
          <p class="settings__note">
            地図をつまんだり動かしたりしにくいときは「切り替え」がおすすめ。
          </p>
        </fieldset>

        <fieldset
          v-else
          class="settings__group"
        >
          <legend>プレイ画面の配置</legend>
          <label
            v-for="option in WIDE_OPTIONS"
            :key="option.value"
            class="settings__option"
          >
            <input
              type="radio"
              name="wide-layout"
              :value="option.value"
              :checked="props.settings.wideLayout === option.value"
              @change="setWide(option.value)"
            >
            <svg
              class="settings__figure settings__figure--wide"
              viewBox="0 0 64 40"
              aria-hidden="true"
            >
              <rect
                x="1"
                y="1"
                width="42"
                height="38"
                rx="3"
                :class="option.value === 'map' ? 'fig-map' : 'fig-pano'"
              />
              <rect
                x="45"
                y="1"
                width="18"
                height="38"
                rx="3"
                :class="option.value === 'map' ? 'fig-pano' : 'fig-map'"
              />
            </svg>
            <span class="settings__text">
              <strong>{{ option.label }}</strong>
              <span>{{ option.note }}</span>
            </span>
          </label>
          <p class="settings__note">
            プレイ中も、左上のボタンで入れ替えられます。
          </p>
        </fieldset>
      </div>

      <div
        v-else
        id="settings-panel-howto"
        class="settings__body"
        role="tabpanel"
        aria-labelledby="settings-tab-howto"
      >
        <ol class="howto">
          <li>
            <strong>地域を選んで「はじめる」</strong>
            <span>ホームで、出題する市町を選びます。</span>
          </li>
          <li>
            <strong>風景を見回す</strong>
            <span>ドラッグで向きを変えたり、ズームしたりできます。その場から歩いて動くことはできません。看板、山の形、道の雰囲気が手がかりです。</span>
          </li>
          <li>
            <strong>地図にピンを置いて回答</strong>
            <span>ここだと思う場所をタップ（クリック）。ピンは何度でも置き直せます。決まったら「回答する」。</span>
          </li>
          <li>
            <strong>近いほど高得点</strong>
            <span>正解との距離で、1ラウンド最高 {{ formatScore(MAX_ROUND_SCORE) }}点。{{ props.rounds }}ラウンドで {{ formatScore(MAX_ROUND_SCORE * props.rounds) }}点満点です。</span>
          </li>
          <li>
            <strong>ふりかえり</strong>
            <span>最後に、全ラウンドの正解を地図と風景で見直せます。結果カードを作って、友だちに送ることもできます。</span>
          </li>
        </ol>
        <p
          v-if="props.dailyLimit !== null"
          class="settings__note"
        >
          1日に遊べるのは {{ props.dailyLimit }} ゲームまでです。
        </p>
        <p class="settings__note">
          地図が操作しにくいときは、「設定」で配置を変えてみてね。
        </p>
      </div>

      <footer class="settings__actions">
        <button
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
.settings {
  width: min(28rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 20px;
  color: var(--text);
  background: var(--surface);
  box-shadow: var(--shadow);
}

.settings[open] {
  animation: settings-in 0.3s var(--ease-out) both;
}

.settings::backdrop {
  background: rgb(10 14 12 / 0.55);
}

/* タブとボタンは動かさず、間の中身だけをスクロールする */
.settings__frame {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  max-height: calc(100dvh - 2rem);
}

.settings__head {
  padding: 1rem 1.25rem 0.5rem;
  border-top: 6px solid var(--accent);
}

.settings__tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 3px;
  border-radius: 999px;
  background: var(--surface-2);
}

.settings__tab {
  padding: 0.45rem 0.5rem;
  border: 0;
  border-radius: 999px;
  color: var(--text);
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  background: transparent;
  cursor: pointer;
  transition:
    background-color 0.2s,
    color 0.2s;
}

.settings__tab[aria-selected='true'] {
  color: var(--accent-text);
  background: var(--accent);
}

.settings__tab:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.settings__body {
  overflow-y: auto;
  padding: 0.5rem 1.25rem 1rem;
  font-size: 0.88rem;
  line-height: 1.6;
  overscroll-behavior: contain;
}

.settings__group {
  display: grid;
  gap: 0.6rem;
  margin: 0;
  padding: 0;
  border: 0;
}

.settings__group legend {
  margin-bottom: 0.6rem;
  padding: 0;
  color: var(--text-h);
  font-weight: 700;
}

.settings__option {
  display: grid;
  grid-template-columns: auto auto 1fr;
  gap: 0.75rem;
  align-items: center;
  padding: 0.7rem 0.85rem;
  border: 1px solid var(--border);
  border-radius: 14px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background-color 0.2s;
}

.settings__option:has(input:checked) {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
}

.settings__option:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.settings__option input {
  width: 1.1rem;
  height: 1.1rem;
  margin: 0;
  accent-color: var(--accent);
}

.settings__figure {
  width: 1.9rem;
  height: auto;
}

.settings__figure--wide {
  width: 3rem;
}

.fig-pano {
  fill: #5e8f76;
}

.fig-map {
  fill: #e4dcc6;
}

.fig-map--back {
  stroke: var(--surface);
  stroke-width: 1.5;
}

.fig-arrow {
  fill: none;
  stroke: #fff;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.settings__text {
  display: grid;
  gap: 0.1rem;
}

.settings__text strong {
  color: var(--text-h);
}

.settings__text span {
  font-size: 0.8rem;
  opacity: 0.85;
}

.settings__note {
  margin: 0.6rem 0 0;
  font-size: 0.8rem;
  opacity: 0.85;
}

.howto {
  display: grid;
  gap: 0.75rem;
  margin: 0.25rem 0 0;
  padding: 0;
  list-style: none;
  counter-reset: step;
}

.howto li {
  display: grid;
  grid-template-columns: 1.6rem 1fr;
  column-gap: 0.6rem;
  counter-increment: step;
}

.howto li::before {
  grid-row: span 2;
  display: grid;
  place-items: center;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 50%;
  color: var(--accent-text);
  font-size: 0.8rem;
  font-weight: 800;
  background: var(--accent);
  content: counter(step);
}

.howto strong {
  color: var(--text-h);
}

.settings__actions {
  display: grid;
  justify-items: center;
  padding: 0.75rem 1.25rem calc(0.9rem + env(safe-area-inset-bottom));
  border-top: 1px solid var(--border);
}

.settings__actions .button {
  width: min(100%, 18rem);
}

@keyframes settings-in {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
}

@media (prefers-reduced-motion: reduce) {
  .settings[open] {
    animation: none;
  }
}
</style>
