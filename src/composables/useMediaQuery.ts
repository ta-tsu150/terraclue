import { onBeforeUnmount, ref, type Ref } from 'vue'

/**
 * メディアクエリに今あてはまるか。画面の向きや幅が変わったら追いかける。
 * matchMedia がない環境（テストなど）では、いつも false。
 */
export function useMediaQuery(query: string): Readonly<Ref<boolean>> {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return ref(false)
  const list = window.matchMedia(query)
  const matches = ref(list.matches)
  const update = (event: MediaQueryListEvent): void => {
    matches.value = event.matches
  }
  list.addEventListener?.('change', update)
  onBeforeUnmount(() => list.removeEventListener?.('change', update))
  return matches
}

/** スマートフォン向けの配置（上下に並べる）にする幅。CSS の @media (max-width: 768px) と合わせる */
export const NARROW_QUERY = '(max-width: 768px)'
