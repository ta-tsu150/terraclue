import { onBeforeUnmount, watch, type Ref } from 'vue'

export type RegionTheme = { light: string; dark: string }

/**
 * 選ばれている地域のテーマの色を、ページ全体（:root）に渡す。
 * style.css が --theme-light / --theme-dark から --accent を決め、ボタン・ピン・背景の色合いが変わる。
 * 色が変わるときは、style.css の @property で滑らかに移り変わる。
 * テーマがない（デモ版）ときは、変数を消していつもの橙に戻す。
 */
export function useRegionTheme(theme: Ref<RegionTheme | undefined>, root: HTMLElement = document.documentElement) {
  function apply(value: RegionTheme | undefined): void {
    if (value) {
      root.style.setProperty('--theme-light', value.light)
      root.style.setProperty('--theme-dark', value.dark)
    } else {
      clear()
    }
  }

  function clear(): void {
    root.style.removeProperty('--theme-light')
    root.style.removeProperty('--theme-dark')
  }

  watch(theme, apply, { immediate: true })
  onBeforeUnmount(clear)
}
