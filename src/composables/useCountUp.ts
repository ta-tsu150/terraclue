import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/**
 * 数字を 0 から目標まで数え上げて見せる（得点の演出）。
 * 正しい値は読み上げ用に別に出すので、ここで返すのは見た目だけの数。
 * 動きを減らす設定のときと、requestAnimationFrame がないときは、すぐに目標の値にする。
 */
export function useCountUp(target: Ref<number>, durationMs = 700) {
  const shown = ref(0)
  let frame = 0

  function animate(to: number): void {
    cancelAnimationFrame(frame)
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || typeof requestAnimationFrame !== 'function' || to === 0) {
      shown.value = to
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      // 最後にゆっくり止まる
      const eased = 1 - (1 - t) ** 3
      shown.value = Math.round(to * eased)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    shown.value = 0
    frame = requestAnimationFrame(step)
  }

  watch(target, animate, { immediate: true })
  onBeforeUnmount(() => cancelAnimationFrame(frame))

  return shown
}
