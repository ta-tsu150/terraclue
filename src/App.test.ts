// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { FakeMapProvider } from './game/fakeProvider'
import { createPlayLimit, type PlayLimit } from './game/playLimit'
import type { Spot } from './game/spots'

const spots: Spot[] = Array.from({ length: 6 }, (_, i) => ({
  id: `s${i + 1}`,
  regionId: 'test',
  lat: 35 + i * 0.01,
  lng: 136,
  enabled: true,
}))

function setup(rounds = 2, playLimit: PlayLimit | null = null) {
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
      playLimit,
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

  it('1日の上限まで遊ぶと、ホームで止まって地図を作らない', async () => {
    const data = new Map<string, string>()
    const playLimit = createPlayLimit({
      limit: 2,
      storage: { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) },
      now: () => new Date('2026-12-14T18:00:00+09:00'),
    })
    const { wrapper, providers } = setup(1, playLimit)
    expect(wrapper.text()).toContain('今日はあと 2 ゲーム遊べます')

    // 1ゲーム目は途中でやめても1ゲームと数える（地図はもう読み込んでいる）
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    await button(wrapper, 'やめる').trigger('click')
    expect(wrapper.text()).toContain('今日はあと 1 ゲーム遊べます')

    // 2ゲーム目を最後まで遊ぶ
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    providers[1]!.placeGuess({ lat: 35, lng: 136 })
    await flushPromises()
    await button(wrapper, '回答する').trigger('click')
    await button(wrapper, '最終結果へ').trigger('click')
    await flushPromises()

    // 「もう一度遊ぶ」はホームに戻るだけで、新しい地図は作らない
    await button(wrapper, 'もう一度遊ぶ').trigger('click')
    await flushPromises()
    expect(providers).toHaveLength(2)
    expect(wrapper.text()).toContain('今日の分（1日 2 ゲーム）は遊び終わりました')
    expect(button(wrapper, 'はじめる').attributes('disabled')).toBeDefined()
  })

  it('デモ版では回数を数えず、表示もしない', () => {
    const { wrapper } = setup()
    expect(wrapper.text()).not.toContain('ゲーム遊べます')
  })

  it('地図サービスが続けられない失敗を知らせたら、エラーを出して片付ける', async () => {
    const { wrapper, providers } = setup()
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    providers[0]!.failWith(new Error('Google マップを読み込めませんでした'))
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Google マップを読み込めませんでした')

    // 片付けたあとは、もう知らせが届いても何も起きない
    providers[0]!.failWith(new Error('2回目'))
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).not.toContain('2回目')
  })

  it('最初の演出のあとにホームが出る。クリックで飛ばせる', async () => {
    vi.useFakeTimers()
    try {
      const wrapper = mount(App, {
        props: { createProvider: () => new FakeMapProvider(), spots, regionName: 'テスト地域', isDemo: false, showIntro: true },
      })
      expect(wrapper.find('.intro').exists()).toBe(true)
      expect(wrapper.text()).not.toContain('はじめる')

      await wrapper.get('.intro').trigger('click')
      expect(wrapper.text()).toContain('はじめる')
      vi.advanceTimersByTime(1000)
      await flushPromises()
      expect(wrapper.find('.intro').exists()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('ラウンドの始めは、読み込みが早く終わっても決めた時間だけ待つ。待つ間にやめても進まない', async () => {
    vi.useFakeTimers()
    try {
      const wrapper = mount(App, {
        props: { createProvider: () => new FakeMapProvider(), spots, regionName: 'テスト地域', isDemo: false, roundIntroMs: 900 },
      })
      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      expect(wrapper.find('.game--loading').exists()).toBe(true)
      await vi.advanceTimersByTimeAsync(899)
      expect(wrapper.find('.game--loading').exists()).toBe(true)
      await vi.advanceTimersByTimeAsync(1)
      expect(wrapper.find('.game--guessing').exists()).toBe(true)

      // 2回目のゲームを始めて、待つ間にやめる
      await button(wrapper, 'やめる').trigger('click')
      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      await button(wrapper, 'やめる').trigger('click')
      await vi.advanceTimersByTimeAsync(1000)
      expect(wrapper.text()).toContain('はじめる')
      expect(wrapper.find('.game').exists()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('地点を作る関数を渡すと、ゲームのたびに作り直す（ランダム出題）', async () => {
    let made = 0
    const wrapper = mount(App, {
      props: {
        createProvider: () => new FakeMapProvider(),
        spots: () => {
          made += 1
          return spots
        },
        regionName: 'テスト地域',
        isDemo: false,
        options: { rounds: 1, random: () => 0 },
      },
    })
    expect(made).toBe(0)
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    expect(made).toBe(1)
    await button(wrapper, 'やめる').trigger('click')
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    expect(made).toBe(2)
  })

  it('途中でやめるとホームに戻る', async () => {
    const { wrapper } = setup()
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    await button(wrapper, 'やめる').trigger('click')
    expect(wrapper.text()).toContain('はじめる')
  })
})
