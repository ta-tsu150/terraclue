<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { RegionChoice } from '../game/setup'

/**
 * 出題地域を横スクロールで選ぶ欄。
 * - 横にスクロール（スワイプ）して、真ん中で止まった地域が選ばれる。
 * - 地域を押しても選べる（真ん中まで動く）。PC 向けに左右の矢印ボタンもある。
 * - キーボードでは ←→（↑↓）・Home・End で選べる（ラジオボタンのグループとして読み上げられる）。
 * 各地域の点は、その地域のテーマの色。
 */
type PickerRegion = Pick<RegionChoice, 'id' | 'prefecture' | 'name' | 'theme'>

const props = defineProps<{
  regions: readonly PickerRegion[]
  modelValue: string
}>()

const emit = defineEmits<{ 'update:modelValue': [id: string] }>()

const track = ref<HTMLElement | null>(null)
let settleTimer: ReturnType<typeof setTimeout> | undefined

/** スクロールが止まってから、真ん中の地域を選ぶまでの待ち時間（ms） */
const SETTLE_MS = 120

function indexOf(id: string): number {
  return props.regions.findIndex((region) => region.id === id)
}

function itemElement(id: string): HTMLElement | null {
  return track.value?.querySelector<HTMLElement>(`[data-region-id="${id}"]`) ?? null
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** 地域を、欄の真ん中までスクロールする */
function centerOn(id: string, smooth: boolean): void {
  const el = itemElement(id)
  const container = track.value
  if (!el || !container) return
  const left = el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2
  container.scrollTo?.({ left, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' })
}

function select(id: string): void {
  if (id !== props.modelValue) emit('update:modelValue', id)
  centerOn(id, true)
}

function step(delta: number): void {
  const next = props.regions[indexOf(props.modelValue) + delta]
  if (next) select(next.id)
}

/** いま欄の真ん中にある地域 */
function centeredId(): string | null {
  const container = track.value
  if (!container) return null
  const middle = container.scrollLeft + container.clientWidth / 2
  let best: { id: string; distance: number } | null = null
  for (const region of props.regions) {
    const el = itemElement(region.id)
    if (!el) continue
    const distance = Math.abs(el.offsetLeft + el.offsetWidth / 2 - middle)
    if (!best || distance < best.distance) best = { id: region.id, distance }
  }
  return best?.id ?? null
}

function onScroll(): void {
  clearTimeout(settleTimer)
  settleTimer = setTimeout(() => {
    const id = centeredId()
    if (id && id !== props.modelValue) emit('update:modelValue', id)
  }, SETTLE_MS)
}

function onKeydown(event: KeyboardEvent): void {
  const moves: Record<string, number | 'first' | 'last'> = {
    ArrowRight: 1,
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowUp: -1,
    Home: 'first',
    End: 'last',
  }
  const move = moves[event.key]
  if (move === undefined) return
  event.preventDefault()
  const target =
    move === 'first'
      ? props.regions[0]
      : move === 'last'
        ? props.regions.at(-1)
        : props.regions[indexOf(props.modelValue) + move]
  if (!target) return
  select(target.id)
  void nextTick(() => itemElement(target.id)?.focus())
}

function onResize(): void {
  centerOn(props.modelValue, false)
}

// 外から選び直されたとき（キーボード・矢印ボタン以外）も、真ん中に合わせる
watch(
  () => props.modelValue,
  (id) => {
    if (centeredId() !== id) centerOn(id, true)
  },
)

onMounted(() => {
  centerOn(props.modelValue, false)
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  clearTimeout(settleTimer)
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <div class="picker">
    <button
      class="picker__arrow picker__arrow--prev"
      type="button"
      aria-label="前の地域"
      :disabled="indexOf(props.modelValue) <= 0"
      @click="step(-1)"
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        aria-hidden="true"
      >
        <path
          d="M15 5 8 12l7 7"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
    <div
      ref="track"
      class="picker__track"
      role="radiogroup"
      aria-label="出題地域"
      @scroll.passive="onScroll"
      @keydown="onKeydown"
    >
      <button
        v-for="region in props.regions"
        :key="region.id"
        class="picker__item"
        type="button"
        role="radio"
        :data-region-id="region.id"
        :aria-checked="region.id === props.modelValue"
        :tabindex="region.id === props.modelValue ? 0 : -1"
        :style="region.theme ? { '--dot-light': region.theme.light, '--dot-dark': region.theme.dark } : undefined"
        @click="select(region.id)"
      >
        <span
          class="picker__dot"
          aria-hidden="true"
        />
        <span
          v-if="region.prefecture"
          class="picker__prefecture"
        >{{ region.prefecture }}</span>
        <span class="picker__name">{{ region.name }}</span>
      </button>
    </div>
    <button
      class="picker__arrow picker__arrow--next"
      type="button"
      aria-label="次の地域"
      :disabled="indexOf(props.modelValue) >= props.regions.length - 1"
      @click="step(1)"
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        aria-hidden="true"
      >
        <path
          d="m9 5 7 7-7 7"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.picker {
  --item-width: 8.5rem;

  position: relative;
  width: 100%;
  /* 横に並んだ地域の幅で、親の欄を広げない */
  min-width: 0;
}

.picker__track {
  position: relative;
  display: flex;
  gap: 0.5rem;
  padding: 0.4rem calc(50% - var(--item-width) / 2);
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  /* 端の地域は薄くして、横に続いていることを見せる */
  mask-image: linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent);
}

.picker__track::-webkit-scrollbar {
  display: none;
}

.picker__item {
  display: grid;
  flex: 0 0 var(--item-width);
  justify-items: center;
  gap: 0.05rem;
  padding: 0.55rem 0.5rem 0.6rem;
  border: 1px solid var(--border);
  border-radius: 16px;
  font: inherit;
  color: var(--text);
  background: color-mix(in srgb, var(--surface) 85%, transparent);
  cursor: pointer;
  opacity: 0.55;
  transform: scale(0.9);
  scroll-snap-align: center;
  transition:
    opacity 0.25s,
    transform 0.3s var(--ease-out),
    border-color 0.25s,
    box-shadow 0.25s;
}

.picker__item[aria-checked='true'] {
  border-color: var(--accent);
  color: var(--text-h);
  opacity: 1;
  transform: scale(1);
  box-shadow: 0 0 0 3px var(--accent-soft);
}

.picker__item:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

.picker__dot {
  width: 0.65rem;
  height: 0.65rem;
  margin-bottom: 0.15rem;
  border-radius: 50%;
  background: var(--dot-light, var(--accent));
}

.picker__prefecture {
  font-size: 0.7rem;
  line-height: 1.2;
}

.picker__name {
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.3;
}

.picker__arrow {
  position: absolute;
  top: 50%;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 50%;
  color: var(--text-h);
  background: var(--surface);
  cursor: pointer;
  transform: translateY(-50%);
  transition: opacity 0.2s;
}

.picker__arrow--prev {
  left: 0;
}

.picker__arrow--next {
  right: 0;
}

.picker__arrow:disabled {
  opacity: 0;
  pointer-events: none;
}

.picker__arrow:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

@media (prefers-color-scheme: dark) {
  .picker__dot {
    background: var(--dot-dark, var(--accent));
  }
}
</style>
