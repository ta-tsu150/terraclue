import { describe, expect, it } from 'vitest'
import { createPlayLimit, quotaDay } from './playLimit'

function memoryStorage() {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('quotaDay', () => {
  it('日本時間の17:00（冬）で日付が変わる', () => {
    expect(quotaDay(new Date('2026-12-14T16:59:00+09:00'))).toBe('2026-12-13')
    expect(quotaDay(new Date('2026-12-14T17:00:00+09:00'))).toBe('2026-12-14')
  })

  it('夏時間の間は日本時間の16:00で日付が変わる', () => {
    expect(quotaDay(new Date('2026-07-01T15:59:00+09:00'))).toBe('2026-06-30')
    expect(quotaDay(new Date('2026-07-01T16:00:00+09:00'))).toBe('2026-07-01')
  })
})

describe('createPlayLimit', () => {
  it('上限まで使うと、それ以上は使えない', () => {
    const limit = createPlayLimit({ limit: 2, storage: memoryStorage(), now: () => new Date('2026-12-14T18:00:00+09:00') })
    expect(limit.remaining()).toBe(2)
    expect(limit.consume()).toBe(true)
    expect(limit.consume()).toBe(true)
    expect(limit.remaining()).toBe(0)
    expect(limit.consume()).toBe(false)
    expect(limit.remaining()).toBe(0)
  })

  it('Google の1日が変わると、また遊べる', () => {
    let now = new Date('2026-12-14T16:00:00+09:00')
    const limit = createPlayLimit({ limit: 1, storage: memoryStorage(), now: () => now })
    expect(limit.consume()).toBe(true)
    expect(limit.consume()).toBe(false)
    now = new Date('2026-12-14T17:00:00+09:00')
    expect(limit.remaining()).toBe(1)
    expect(limit.consume()).toBe(true)
  })

  it('ページを開き直しても、同じ日の回数は残る', () => {
    const storage = memoryStorage()
    const now = () => new Date('2026-12-14T18:00:00+09:00')
    createPlayLimit({ limit: 3, storage, now }).consume()
    expect(createPlayLimit({ limit: 3, storage, now }).remaining()).toBe(2)
  })

  it('保存された値が壊れていたら、0回として扱う', () => {
    const storage = memoryStorage()
    const now = () => new Date('2026-12-14T18:00:00+09:00')
    for (const broken of ['{', '{"day":"2026-12-14","count":-5}', '{"day":"2026-12-14","count":"x"}']) {
      storage.data.set('terraclue:plays', broken)
      expect(createPlayLimit({ limit: 3, storage, now }).remaining()).toBe(3)
    }
  })

  it('保存できなくても遊べる', () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    const limit = createPlayLimit({ limit: 1, storage })
    expect(limit.consume()).toBe(true)
  })
})
