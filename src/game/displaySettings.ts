import { browserStorage, type SimpleStorage } from './storage'

/**
 * プレイ画面の配置の設定（ホームの歯車から選ぶ）。
 *
 * - phoneLayout：幅の狭い画面（スマートフォン）での配置。
 *   - standard：上に風景、下に地図（両方を見ながら遊ぶ）。
 *   - switch：風景と地図のどちらかを大きく出して、ボタンで切り替える（地図を広く使える）。
 * - wideLayout：幅の広い画面（PC）で、大きく出すほう。プレイ中のボタンでも入れ替えられる。
 *
 * どちらも見せ方だけの違いで、地図と風景を作り直さない（Google への読み込みは増えない）。
 * このブラウザの localStorage に覚える。
 */
export type PhoneLayout = 'standard' | 'switch'
export type WideLayout = 'panorama' | 'map'

export interface DisplaySettings {
  phoneLayout: PhoneLayout
  wideLayout: WideLayout
}

export const DEFAULT_DISPLAY_SETTINGS: Readonly<DisplaySettings> = {
  phoneLayout: 'standard',
  wideLayout: 'panorama',
}

export interface DisplaySettingsStore {
  load(): DisplaySettings
  save(settings: DisplaySettings): void
}

export interface DisplaySettingsStoreOptions {
  /** 既定は localStorage。使えないときは、ページを開いている間だけ覚える */
  storage?: SimpleStorage
  key?: string
}

const PHONE_LAYOUTS: readonly PhoneLayout[] = ['standard', 'switch']
const WIDE_LAYOUTS: readonly WideLayout[] = ['panorama', 'map']

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

export function createDisplaySettingsStore(options: DisplaySettingsStoreOptions = {}): DisplaySettingsStore {
  const storage = options.storage ?? browserStorage()
  const key = options.key ?? 'terraclue:display'
  return {
    load() {
      try {
        const saved = JSON.parse(storage.getItem(key) ?? '{}') as Partial<Record<keyof DisplaySettings, unknown>>
        // 知らない値（古い版や壊れた値）は既定に戻す
        return {
          phoneLayout: pick(saved.phoneLayout, PHONE_LAYOUTS, DEFAULT_DISPLAY_SETTINGS.phoneLayout),
          wideLayout: pick(saved.wideLayout, WIDE_LAYOUTS, DEFAULT_DISPLAY_SETTINGS.wideLayout),
        }
      } catch {
        return { ...DEFAULT_DISPLAY_SETTINGS }
      }
    },
    save(settings) {
      try {
        storage.setItem(key, JSON.stringify({ phoneLayout: settings.phoneLayout, wideLayout: settings.wideLayout }))
      } catch {
        // 保存できなくても、開いている間は選んだ配置で遊べる
      }
    },
  }
}

/** 保存しない入れ物（テストや、保存先を渡さないとき） */
export function memoryDisplaySettingsStore(initial: Partial<DisplaySettings> = {}): DisplaySettingsStore {
  let current: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, ...initial }
  return {
    load: () => ({ ...current }),
    save: (settings) => {
      current = { ...settings }
    },
  }
}
