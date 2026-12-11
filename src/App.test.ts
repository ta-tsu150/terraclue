// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import App from './App.vue'
import { FakeMapProvider } from './game/fakeProvider'
import type { Spot } from './game/spots'

const spots: Spot[] = Array.from({ length: 6 }, (_, i) => ({
  id: `s${i + 1}`,
  regionId: 'test',
  lat: 35 + i * 0.01,
  lng: 136,
  enabled: true,
}))

function setup(rounds = 2) {
  const providers: FakeMapProvider[] = []
  const wrapper = mount(App, {
    props: {
      createProvider: () => {
        const provider = new FakeMapProvider()
        providers.push(provider)
        return provider
      },
      spots,
      regionName: 'テスト地域',
      isDemo: false,
      options: { rounds, random: () => 0 },
    },
  })
  return { wrapper, providers }
}

function button(wrapper: ReturnType<typeof setup>['wrapper'], label: string) {
  const found = wrapper.findAll('button').find((b) => b.text() === label)
  if (!found) throw new Error(`ボタン「${label}」がない`)
  return found
}

describe('App', () => {
  it('ホームから最終結果まで遊べる', async () => {
    const { wrapper, providers } = setup(2)
    expect(wrapper.text()).toContain('テスト地域')

    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    expect(providers).toHaveLength(1)
    const provider = providers[0]!
    expect(provider.mountCount).toBe(1)
    expect(wrapper.text()).toContain('ラウンド 1 / 2')
    expect(button(wrapper, '回答する').attributes('disabled')).toBeDefined()

    // 1ラウンド目：正解ちょうどにピンを置く
    provider.placeGuess(provider.shown[0]!)
    await flushPromises()
    await button(wrapper, '回答する').trigger('click')
    expect(wrapper.text()).toContain('5,000点')
    expect(wrapper.text()).toContain('正解まで 0 m')

    await button(wrapper, '次のラウンドへ').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('ラウンド 2 / 2')

    // 2ラウンド目：正解から北に約1.1km（緯度 0.01 度）
    const answer = provider.shown[1]!
    provider.placeGuess({ lat: answer.lat + 0.01, lng: answer.lng })
    await flushPromises()
    await button(wrapper, '回答する').trigger('click')
    await button(wrapper, '最終結果へ').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('結果')
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
    // 地図とパノラマは1ゲームで1回だけ作られ、最後に片付けられる
    expect(provider.mountCount).toBe(1)
    expect(provider.shown).toHaveLength(2)
  })

  it('ピンを置くまで回答できない', async () => {
    const { wrapper } = setup()
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    await button(wrapper, '回答する').trigger('click')
    expect(wrapper.text()).toContain('地図をクリックしてピンを置く')
    expect(wrapper.text()).not.toContain('正解まで')
  })

  it('もう一度遊ぶと、新しい地図サービスで最初から始まる', async () => {
    const { wrapper, providers } = setup(1)
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    providers[0]!.placeGuess({ lat: 35, lng: 136 })
    await flushPromises()
    await button(wrapper, '回答する').trigger('click')
    await button(wrapper, '最終結果へ').trigger('click')
    await flushPromises()

    await button(wrapper, 'もう一度遊ぶ').trigger('click')
    await flushPromises()
    expect(providers).toHaveLength(2)
    expect(wrapper.text()).toContain('ラウンド 1 / 1')
    expect(wrapper.text()).toContain('合計 0点')
  })

  it('地点が足りないときはエラーを出してホームに戻れる', async () => {
    const { wrapper } = setup(10)
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('ラウンドに足りません')

    await button(wrapper, 'ホームへ').trigger('click')
    expect(wrapper.text()).toContain('はじめる')
  })

  it('途中でやめるとホームに戻る', async () => {
    const { wrapper } = setup()
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    await button(wrapper, 'やめる').trigger('click')
    expect(wrapper.text()).toContain('はじめる')
  })
})
