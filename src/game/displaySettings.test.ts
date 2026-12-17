import { describe, expect, it } from 'vitest'
import { createDisplaySettingsStore, DEFAULT_DISPLAY_SETTINGS } from './displaySettings'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('createDisplaySettingsStore', () => {
  it('はじめは標準の配置（スマートフォンは上下、PC は風景を大きく）', () => {
    expect(createDisplaySettingsStore({ storage: memoryStorage() }).load()).toEqual(DEFAULT_DISPLAY_SETTINGS)
    expect(DEFAULT_DISPLAY_SETTINGS).toEqual({ phoneLayout: 'standard', wideLayout: 'panorama' })
  })

  it('選んだ配置を覚えて、次に開いたときも使う', () => {
    const storage = memoryStorage()
    createDisplaySettingsStore({ storage }).save({ phoneLayout: 'switch', wideLayout: 'map' })
    expect(createDisplaySettingsStore({ storage }).load()).toEqual({ phoneLayout: 'switch', wideLayout: 'map' })
  })

  it('知らない値や壊れた値は、既定に戻す', () => {
    const odd = memoryStorage({ 'terraclue:display': '{"phoneLayout":"tiles","wideLayout":"map"}' })
    expect(createDisplaySettingsStore({ storage: odd }).load()).toEqual({ phoneLayout: 'standard', wideLayout: 'map' })
    const broken = memoryStorage({ 'terraclue:display': '{' })
    expect(createDisplaySettingsStore({ storage: broken }).load()).toEqual(DEFAULT_DISPLAY_SETTINGS)
  })

  it('保存できなくても止まらない', () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    const store = createDisplaySettingsStore({ storage })
    expect(store.load()).toEqual(DEFAULT_DISPLAY_SETTINGS)
    expect(() => store.save({ phoneLayout: 'switch', wideLayout: 'map' })).not.toThrow()
  })
})
