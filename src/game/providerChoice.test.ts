import { describe, expect, it } from 'vitest'
import { chooseProviderKind } from './providerChoice'

describe('chooseProviderKind', () => {
  it('キーがなければ、何を指定してもデモ版', () => {
    for (const dev of [true, false]) {
      for (const search of ['', '?provider=google', '?provider=demo']) {
        expect(chooseProviderKind({ dev, hasKey: false, search })).toBe('demo')
      }
    }
  })

  it('開発サーバーでは ?provider=google を付けたときだけ Google 版', () => {
    expect(chooseProviderKind({ dev: true, hasKey: true, search: '' })).toBe('demo')
    expect(chooseProviderKind({ dev: true, hasKey: true, search: '?provider=demo' })).toBe('demo')
    expect(chooseProviderKind({ dev: true, hasKey: true, search: '?provider=google' })).toBe('google')
  })

  it('本番はキーがあれば Google 版。?provider=demo でデモ版', () => {
    expect(chooseProviderKind({ dev: false, hasKey: true, search: '' })).toBe('google')
    expect(chooseProviderKind({ dev: false, hasKey: true, search: '?provider=google' })).toBe('google')
    expect(chooseProviderKind({ dev: false, hasKey: true, search: '?provider=demo' })).toBe('demo')
  })
})
