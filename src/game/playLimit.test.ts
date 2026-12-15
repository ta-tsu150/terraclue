import { describe, expect, it } from 'vitest'
import { createPlayLimit, formatResetTime, nextQuotaReset, quotaDay } from './playLimit'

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

describe('nextQuotaReset', () => {
  it('次に日付が変わる時刻を返す（冬は日本時間の17:00）', () => {
    expect(nextQuotaReset(new Date('2026-12-15T14:20:00+09:00'))).toEqual(new Date('2026-12-15T17:00:00+09:00'))
    expect(nextQuotaReset(new Date('2026-12-15T17:00:00+09:00'))).toEqual(new Date('2026-12-16T17:00:00+09:00'))
  })

  it('夏時間の間は日本時間の16:00', () => {
    expect(nextQuotaReset(new Date('2026-07-01T10:00:00+09:00'))).toEqual(new Date('2026-07-01T16:00:00+09:00'))
  })
})

describe('formatResetTime', () => {
  // 遊ぶ人の時計で言う（テストを動かすパソコンの時間帯によらないよう、その時計で日時を作る）
  it('今日か明日かと、時刻を言う', () => {
    const now = new Date(2026, 11, 15, 14, 0)
    expect(formatResetTime(new Date(2026, 11, 15, 17, 0), now)).toBe('今日の 17:00')
    expect(formatResetTime(new Date(2026, 11, 16, 17, 0), now)).toBe('明日の 17:00')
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
