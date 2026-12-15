import { describe, expect, it } from 'vitest'
import { createTermsConsent } from './termsConsent'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('createTermsConsent', () => {
  it('はじめは未同意で、同意すると版番号を覚える', () => {
    const storage = memoryStorage()
    const consent = createTermsConsent({ storage, version: 3 })
    expect(consent.accepted()).toBe(false)
    consent.accept()
    expect(consent.accepted()).toBe(true)
    expect(storage.data.get('terraclue:terms-accepted')).toBe('3')
    // 次に開いたときも同意済み
    expect(createTermsConsent({ storage, version: 3 }).accepted()).toBe(true)
  })

  it('内容を変えて版を上げると、もう一度同意を求める', () => {
    const storage = memoryStorage({ 'terraclue:terms-accepted': '1' })
    expect(createTermsConsent({ storage, version: 1 }).accepted()).toBe(true)
    expect(createTermsConsent({ storage, version: 2 }).accepted()).toBe(false)
  })

  it('保存できなくても、開いている間は同意済みになる', () => {
    const consent = createTermsConsent({
      storage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('quota')
        },
      },
    })
    consent.accept()
    expect(consent.accepted()).toBe(true)
  })
})
