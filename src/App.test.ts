// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { NARROW_QUERY } from './composables/useMediaQuery'
import { memoryDisplaySettingsStore, type DisplaySettingsStore } from './game/displaySettings'
import { FakeMapProvider } from './game/fakeProvider'
import { createPlayLimit, type PlayLimit } from './game/playLimit'
import type { RegionChoice } from './game/setup'
import type { Spot } from './game/spots'

const spots: Spot[] = Array.from({ length: 6 }, (_, i) => ({
  id: `s${i + 1}`,
  regionId: 'test',
  lat: 35 + i * 0.01,
  lng: 136,
  enabled: true,
}))

/** 出題地域が1つだけのとき（デモ版と同じ形） */
function testRegion(overrides: Partial<RegionChoice> = {}): RegionChoice {
  return {
    id: 'test',
    name: 'テスト地域',
    createProvider: () => new FakeMapProvider(),
    spots,
    options: { random: () => 0 },
    ...overrides,
  }
}

function setup(rounds = 2, playLimit: PlayLimit | null = null) {
  const providers: FakeMapProvider[] = []
  const wrapper = mount(App, {
    props: {
      regions: [
        testRegion({
          createProvider: () => {
            const provider = new FakeMapProvider()
            providers.push(provider)
            return provider
          },
        }),
      ],
      isDemo: false,
      rounds,
      playLimit,
    },
  })
  return { wrapper, providers }
}

/** プレイ中の「やめる」から、確認で「やめてホームへ」を選ぶ */
async function quit(wrapper: ReturnType<typeof setup>['wrapper']) {
  await button(wrapper, 'やめる').trigger('click')
  await button(wrapper, 'やめてホームへ').trigger('click')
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

    expect(wrapper.text()).toContain('ふりかえり')
    const rounds = () => wrapper.findAll('.result__round')
    expect(rounds()).toHaveLength(2)
    expect(rounds()[1]!.text()).toContain('1.1 km')
    // 結果でも地図とパノラマを残して、ふりかえりに使う（1ゲームで作るのは1回だけ）
    expect(provider.mountCount).toBe(1)
    expect(provider.shown).toHaveLength(2)
    expect(provider.reviewLog).toEqual(['start'])
    expect(rounds()[0]!.attributes('aria-current')).toBe('true')

    // ラウンドを選ぶと、その場所に切り替わる
    await rounds()[1]!.trigger('click')
    expect(provider.reviewLog).toEqual(['start', 1])
    expect(rounds()[1]!.attributes('aria-current')).toBe('true')
    expect(rounds()[0]!.attributes('aria-current')).toBeUndefined()
    expect(button(wrapper, '地図で全体を見る').attributes('aria-pressed')).toBe('false')
    await button(wrapper, '地図で全体を見る').trigger('click')
    expect(provider.reviewLog).toEqual(['start', 1, 'overview'])
    expect(button(wrapper, '地図で全体を見る').attributes('aria-pressed')).toBe('true')
    // デモ版（リンクを持たない地域）では、外の地図へのリンクを出さない
    expect(wrapper.find('.result__link').exists()).toBe(false)
    // テキストをコピーする機能はなくした
    expect(wrapper.findAll('button').some((b) => b.text() === '結果をコピー')).toBe(false)

    await button(wrapper, 'ホームへ').trigger('click')
    expect(wrapper.text()).toContain('はじめる')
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

    // 1ゲーム目は途中でやめても1ゲームと数える（地図はもう読み込んでいる）。確認でもそう伝える
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    await button(wrapper, 'やめる').trigger('click')
    expect(wrapper.find('dialog.quit').text()).toContain('今日遊んだ 1 ゲームに数えます')
    await button(wrapper, 'やめてホームへ').trigger('click')
    expect(wrapper.text()).toContain('今日はあと 1 ゲーム遊べます')

    // 2ゲーム目を最後まで遊ぶ
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    providers[1]!.placeGuess({ lat: 35, lng: 136 })
    await flushPromises()
    await button(wrapper, '回答する').trigger('click')
    await button(wrapper, '最終結果へ').trigger('click')
    await flushPromises()

    // 最終結果では「もう一度遊ぶ」の代わりに、また遊べる時刻を出す
    expect(wrapper.findAll('button').some((b) => b.text() === 'もう一度遊ぶ')).toBe(false)
    expect(wrapper.get('.result__limit').text()).toContain('今日の 2 ゲームはこれでおしまい')
    expect(wrapper.get('.result__limit').text()).toContain('開発者のお財布')

    // ホームでも止まって、新しい地図は作らない
    await button(wrapper, 'ホームへ').trigger('click')
    await flushPromises()
    expect(providers).toHaveLength(2)
    expect(wrapper.text()).toContain('今日はここまで')
    expect(wrapper.text()).toContain('地図の代金を開発者が払う')
    expect(button(wrapper, 'はじめる').attributes('disabled')).toBeDefined()
  })

  it('上限まで遊んだあと、回数が戻る時刻を過ぎると、開いたままでもまた遊べる', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    try {
      vi.setSystemTime(new Date('2026-12-15T16:00:00+09:00'))
      const data = new Map([['terraclue:plays', JSON.stringify({ day: '2026-12-14', count: 1 })]])
      const playLimit = createPlayLimit({
        limit: 1,
        storage: { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) },
      })
      const { wrapper } = setup(1, playLimit)
      expect(wrapper.text()).toContain('今日はここまで')
      expect(button(wrapper, 'はじめる').attributes('disabled')).toBeDefined()

      // 日本時間の17:00（冬）で戻る
      vi.advanceTimersByTime(60 * 60 * 1000 + 1000)
      await flushPromises()
      expect(wrapper.text()).not.toContain('今日はここまで')
      expect(wrapper.text()).toContain('今日はあと 1 ゲーム遊べます')
      expect(button(wrapper, 'はじめる').attributes('disabled')).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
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
        props: { regions: [testRegion()], isDemo: false, showIntro: true },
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
        props: { regions: [testRegion()], isDemo: false, roundIntroMs: 900 },
      })
      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      expect(wrapper.find('.game--loading').exists()).toBe(true)
      await vi.advanceTimersByTimeAsync(899)
      expect(wrapper.find('.game--loading').exists()).toBe(true)
      await vi.advanceTimersByTimeAsync(1)
      expect(wrapper.find('.game--guessing').exists()).toBe(true)

      // 2回目のゲームを始めて、待つ間にやめる
      await quit(wrapper)
      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      await quit(wrapper)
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
        regions: [
          testRegion({
            spots: () => {
              made += 1
              return spots
            },
          }),
        ],
        isDemo: false,
        rounds: 1,
      },
    })
    expect(made).toBe(0)
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    expect(made).toBe(1)
    await quit(wrapper)
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    expect(made).toBe(2)
  })

  it('途中でやめるときは確認する。続けるとそのまま、やめるとホームに戻る', async () => {
    const { wrapper } = setup()
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    await button(wrapper, 'やめる').trigger('click')
    expect(wrapper.find('dialog.quit').text()).toContain('ゲームをやめる？')
    // 回数を数えないとき（デモ版）は、回数の話をしない
    expect(wrapper.find('dialog.quit').text()).not.toContain('1 ゲームに数えます')
    await button(wrapper, '続ける').trigger('click')
    expect(wrapper.find('dialog.quit').exists()).toBe(false)
    expect(wrapper.text()).toContain('ラウンド 1 / 2')

    await quit(wrapper)
    expect(wrapper.find('dialog.quit').exists()).toBe(false)
    expect(wrapper.text()).toContain('はじめる')
  })

  it('ホームには、作者のほかの作品の一覧へのリンクがある。ゲームの途中には出さない', async () => {
    const { wrapper } = setup()
    const link = wrapper.findAll('a').find((a) => a.text() === 'ほかの作品も見る')
    expect(link?.attributes('href')).toBe('/playground/')
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('ほかの作品も見る')
  })

  describe('出題地域を選ぶ', () => {
    function setupRegions() {
      const made: string[] = []
      const providers: FakeMapProvider[] = []
      const region = (id: string, name: string, light: string, dark: string): RegionChoice => ({
        id,
        prefecture: '三重県',
        name,
        theme: { light, dark },
        outline: {
          area: [[{ lat: 35, lng: 136 }, { lat: 35.1, lng: 136 }, { lat: 35.1, lng: 136.1 }]],
          bounds: { south: 35, north: 35.1, west: 136, east: 136.1 },
          credit: '境界の出典',
        },
        placeLink: (point) => `https://maps.example/?at=${point.lat},${point.lng}`,
        createProvider: () => {
          made.push(id)
          const provider = new FakeMapProvider()
          providers.push(provider)
          return provider
        },
        spots,
        options: { random: () => 0, scaleMeters: id === 'b' ? 600 : 3_000 },
      })
      const wrapper = mount(App, {
        attachTo: document.body,
        props: {
          regions: [region('a', '桑名市', '#8e3f8f', '#d78ad8'), region('b', '川越町', '#1f74b0', '#55b4f2'), region('c', '四日市市', '#e0562a', '#ff7342')],
          initialRegionId: 'b',
          isDemo: false,
          rounds: 1,
        },
      })
      return { wrapper, made, providers }
    }

    const root = document.documentElement
    const radios = (wrapper: ReturnType<typeof setupRegions>['wrapper']) => wrapper.findAll('[role="radio"]')

    it('地域が2つ以上なら横に並べ、最初は指定の地域。テーマの色もその地域になる', () => {
      const { wrapper } = setupRegions()
      expect(wrapper.find('[role="radiogroup"]').exists()).toBe(true)
      expect(radios(wrapper).map((r) => r.text())).toEqual(['三重県桑名市', '三重県川越町', '三重県四日市市'])
      expect(radios(wrapper).map((r) => r.attributes('aria-checked'))).toEqual(['false', 'true', 'false'])
      expect(root.style.getPropertyValue('--theme-light')).toBe('#1f74b0')
      expect(root.style.getPropertyValue('--theme-dark')).toBe('#55b4f2')
      wrapper.unmount()
    })

    it('別の地域を選ぶとテーマの色が変わり、その地域でゲームが始まる', async () => {
      const { wrapper, made } = setupRegions()
      await radios(wrapper)[0]!.trigger('click')
      expect(radios(wrapper)[0]!.attributes('aria-checked')).toBe('true')
      expect(root.style.getPropertyValue('--theme-light')).toBe('#8e3f8f')

      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      expect(made).toEqual(['a'])
      await quit(wrapper)

      // ホームに戻っても、選んだ地域のまま
      expect(radios(wrapper)[0]!.attributes('aria-checked')).toBe('true')
      wrapper.unmount()
      // 片付けたら、テーマの色を消す
      expect(root.style.getPropertyValue('--theme-light')).toBe('')
    })

    it('キーボードの矢印でも選べる。端より先には進まない', async () => {
      const { wrapper } = setupRegions()
      const group = wrapper.get('[role="radiogroup"]')
      await group.trigger('keydown', { key: 'ArrowRight' })
      expect(radios(wrapper)[2]!.attributes('aria-checked')).toBe('true')
      await group.trigger('keydown', { key: 'ArrowRight' })
      expect(radios(wrapper)[2]!.attributes('aria-checked')).toBe('true')
      await group.trigger('keydown', { key: 'Home' })
      expect(radios(wrapper)[0]!.attributes('aria-checked')).toBe('true')
      expect(wrapper.get('button[aria-label="前の地域"]').attributes('disabled')).toBeDefined()
      await wrapper.get('button[aria-label="次の地域"]').trigger('click')
      expect(radios(wrapper)[1]!.attributes('aria-checked')).toBe('true')
      wrapper.unmount()
    })

    it('最後まで遊ぶと、結果に地域名が出て、正解の場所を開くリンクがある。採点はその地域の尺度', async () => {
      const { wrapper, providers } = setupRegions()
      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      const provider = providers[0]!
      const answer = provider.shown[0]!
      // 川越町の尺度は 600m。北に約600m（緯度 0.0054 度）外すと、1,839点前後
      provider.placeGuess({ lat: answer.lat + 0.0054, lng: answer.lng })
      await flushPromises()
      await button(wrapper, '回答する').trigger('click')
      expect(wrapper.text()).toMatch(/1,8\d\d点/)
      await button(wrapper, '最終結果へ').trigger('click')
      await flushPromises()
      expect(wrapper.get('.result__region').text()).toBe('三重県 川越町')
      const link = wrapper.get('.result__link')
      expect(link.attributes('href')).toBe(`https://maps.example/?at=${answer.lat},${answer.lng}`)
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toContain('noopener')
      wrapper.unmount()
    })

    describe('結果カード', () => {
      async function playToFinal() {
        const context = setupRegions()
        const { wrapper, providers } = context
        await button(wrapper, 'はじめる').trigger('click')
        await flushPromises()
        providers[0]!.placeGuess(providers[0]!.shown[0]!)
        await flushPromises()
        await button(wrapper, '回答する').trigger('click')
        await button(wrapper, '最終結果へ').trigger('click')
        await flushPromises()
        return context
      }

      /** happy-dom の Canvas は描けないので、描いた文字を記録するフェイクに差し替える */
      function stubCanvas() {
        const texts: string[] = []
        const ctx = new Proxy({} as Record<string, unknown>, {
          get: (object, key: string) => {
            if (key === 'fillText') return (text: string) => texts.push(text)
            if (key === 'measureText') return (text: string) => ({ width: text.length * 20 })
            if (key === 'createLinearGradient') return () => ({ addColorStop: () => {} })
            return key in object ? object[key] : () => {}
          },
          set: (object, key: string, value) => {
            object[key] = value
            return true
          },
        })
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
        vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) =>
          callback(new Blob(['png'], { type: 'image/png' })),
        )
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:card')
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
        return texts
      }

      it('作ると画像を見せて保存できる。写真と正解の位置は入れない', async () => {
        const texts = stubCanvas()
        try {
          const { wrapper } = await playToFinal()
          await button(wrapper, '結果カードを作る').trigger('click')
          await flushPromises()
          const dialog = wrapper.get('.card-dialog')
          expect(dialog.get('img').attributes('src')).toBe('blob:card')
          expect(dialog.get('img').attributes('alt')).toContain('三重県 川越町')
          const save = dialog.findAll('a').find((a) => a.text() === '画像を保存')!
          expect(save.attributes('href')).toBe('blob:card')
          expect(save.attributes('download')).toMatch(/^terraclue-\d{8}\.png$/)
          // 共有メニューがない端末では、共有のボタンを出さない
          expect(dialog.findAll('button').some((b) => b.text() === '共有する')).toBe(false)
          expect(texts).toContain('三重県 川越町')
          expect(texts).toContain('5,000')
          expect(texts).toContain('境界の出典')
          expect(texts.join(' ')).not.toMatch(/35\.\d|136\.\d/)

          await dialog.findAll('button').find((b) => b.text() === '閉じる')!.trigger('click')
          expect(wrapper.find('.card-dialog').exists()).toBe(false)
          expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card')
          wrapper.unmount()
        } finally {
          vi.restoreAllMocks()
        }
      })

      it('共有メニューがある端末では、画像のファイルを共有できる', async () => {
        stubCanvas()
        const share = vi.fn<(data: ShareData) => Promise<void>>(async () => {})
        vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share })
        try {
          const { wrapper } = await playToFinal()
          await button(wrapper, '結果カードを作る').trigger('click')
          await flushPromises()
          await wrapper.get('.card-dialog').findAll('button').find((b) => b.text() === '共有する')!.trigger('click')
          await flushPromises()
          const files = share.mock.calls[0]?.[0].files ?? []
          expect(files).toHaveLength(1)
          expect(files[0]!.type).toBe('image/png')
          wrapper.unmount()
        } finally {
          vi.unstubAllGlobals()
          vi.restoreAllMocks()
        }
      })

      it('描けない端末では、作れなかったと伝える', async () => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
        try {
          const { wrapper } = await playToFinal()
          await button(wrapper, '結果カードを作る').trigger('click')
          await flushPromises()
          expect(wrapper.get('.card-dialog [role="alert"]').text()).toContain('画像を作れませんでした')
          wrapper.unmount()
        } finally {
          vi.restoreAllMocks()
        }
      })
    })

    it('地域が1つだけ（デモ版）なら選ぶ欄は出さず、テーマの色も渡さない', () => {
      const { wrapper } = setup()
      expect(wrapper.find('[role="radiogroup"]').exists()).toBe(false)
      expect(wrapper.text()).toContain('テスト地域')
      expect(root.style.getPropertyValue('--theme-light')).toBe('')
    })
  })
})

describe('利用規約', () => {
  function memoryConsent(accepted = false) {
    let value = accepted
    return {
      accepted: () => value,
      accept: vi.fn(() => {
        value = true
      }),
    }
  }

  function mountWithTerms(consent: ReturnType<typeof memoryConsent>) {
    const providers: FakeMapProvider[] = []
    const wrapper = mount(App, {
      attachTo: document.body,
      props: {
        regions: [
          testRegion({
            createProvider: () => {
              const provider = new FakeMapProvider()
              providers.push(provider)
              return provider
            },
          }),
        ],
        isDemo: false,
        rounds: 1,
        termsConsent: consent,
      },
    })
    return { wrapper, providers }
  }

  it('初めて開くと説明が出て、同意するまで始められない', async () => {
    const consent = memoryConsent()
    const { wrapper, providers } = mountWithTerms(consent)
    const dialog = wrapper.find('dialog.terms')
    expect(dialog.exists()).toBe(true)
    expect(dialog.text()).toContain('はじめる前に')
    // Google の決まりで伝えること（規約の URL は Google の指定どおり）
    expect(dialog.text()).toContain('Google マップの機能とコンテンツを使っています')
    const links = dialog.findAll('a').map((a) => a.attributes('href'))
    expect(links).toContain('https://maps.google.com/help/terms_maps/')
    expect(links).toContain('https://policies.google.com/privacy')

    // Esc では閉じない
    const cancel = new Event('cancel', { cancelable: true })
    dialog.element.dispatchEvent(cancel)
    expect(cancel.defaultPrevented).toBe(true)

    await button(wrapper, '同意する').trigger('click')
    expect(consent.accept).toHaveBeenCalledOnce()
    expect(wrapper.find('dialog.terms').exists()).toBe(false)
    expect(providers).toHaveLength(0)

    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    expect(providers).toHaveLength(1)
    wrapper.unmount()
  })

  it('同意済みなら説明は出ず、ホームの「利用規約・クレジット」から読み返せる', async () => {
    const { wrapper } = mountWithTerms(memoryConsent(true))
    expect(wrapper.find('dialog.terms').exists()).toBe(false)

    await button(wrapper, '利用規約・クレジット').trigger('click')
    const dialog = wrapper.find('dialog.terms')
    expect(dialog.text()).toContain('利用規約とクレジット')
    expect(dialog.text()).not.toContain('同意する')
    await button(wrapper, '閉じる').trigger('click')
    expect(wrapper.find('dialog.terms').exists()).toBe(false)
    wrapper.unmount()
  })

  it('デモ版（同意を渡さない）では説明もリンクも出ない', () => {
    const { wrapper } = setup(1)
    expect(wrapper.find('dialog.terms').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('利用規約・クレジット')
  })
})

describe('風景を広げる', () => {
  it('全画面にできない端末では、風景を広げて地図に戻せる。次のラウンドで元に戻る', async () => {
    const { wrapper, providers } = setup(2)
    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    const game = () => wrapper.find('main.game')

    await button(wrapper, '風景を広げる').trigger('click')
    expect(game().classes()).toContain('game--expanded')
    await button(wrapper, '地図に戻る').trigger('click')
    expect(game().classes()).not.toContain('game--expanded')

    // Esc でも戻る
    await button(wrapper, '風景を広げる').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(game().classes()).not.toContain('game--expanded')

    // 結果を見ている間に広げても、次のラウンドでは元の画面から始まる
    const provider = providers[0]!
    provider.placeGuess(provider.shown[0]!)
    await flushPromises()
    await button(wrapper, '回答する').trigger('click')
    await button(wrapper, '風景を広げる').trigger('click')
    expect(game().classes()).toContain('game--expanded')
    await button(wrapper, '次のラウンドへ').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('ラウンド 2 / 2')
    expect(game().classes()).not.toContain('game--expanded')
    wrapper.unmount()
  })

  it('全画面にできる端末（PC・Android）では出さない（Google の全画面ボタンを使う）', async () => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, get: () => true })
    try {
      const { wrapper } = setup(1)
      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      expect(wrapper.findAll('button').some((b) => b.text() === '風景を広げる')).toBe(false)
      wrapper.unmount()
    } finally {
      Reflect.deleteProperty(document, 'fullscreenEnabled')
    }
  })
})

describe('設定と遊び方', () => {
  function mountWithSettings(store: DisplaySettingsStore, rounds = 2) {
    const providers: FakeMapProvider[] = []
    const wrapper = mount(App, {
      attachTo: document.body,
      props: {
        regions: [
          testRegion({
            createProvider: () => {
              const provider = new FakeMapProvider()
              providers.push(provider)
              return provider
            },
          }),
        ],
        isDemo: false,
        rounds,
        displaySettings: store,
      },
    })
    return { wrapper, providers }
  }

  /** スマートフォンの幅のふりをする（matchMedia が、狭い画面のクエリにだけあてはまる） */
  function pretendNarrow() {
    return vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query === NARROW_QUERY,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    )
  }

  it('ホームの歯車から開いて、遊び方を読める。閉じるとホームに戻る', async () => {
    const { wrapper } = mountWithSettings(memoryDisplaySettingsStore())
    await wrapper.find('button[aria-label="設定と遊び方"]').trigger('click')
    const dialog = () => wrapper.find('dialog.settings')
    expect(dialog().exists()).toBe(true)
    // 開くと設定のタブ。PC の幅では、PC の配置を選ぶ
    expect(dialog().text()).toContain('風景を大きく')
    expect(dialog().text()).not.toContain('切り替え')

    await button(wrapper, '遊び方').trigger('click')
    expect(dialog().text()).toContain('地図にピンを置いて回答')
    expect(dialog().text()).toContain('2ラウンドで 10,000点満点')

    await button(wrapper, '閉じる').trigger('click')
    expect(wrapper.find('dialog.settings').exists()).toBe(false)
    wrapper.unmount()
  })

  it('PC：設定で地図を大きくすると、プレイ画面で地図が大きい側に来る。プレイ中のボタンで戻せて、覚えておく', async () => {
    const store = memoryDisplaySettingsStore()
    const { wrapper } = mountWithSettings(store)
    await wrapper.find('button[aria-label="設定と遊び方"]').trigger('click')
    await wrapper.find('input[name="wide-layout"][value="map"]').setValue(true)
    expect(store.load().wideLayout).toBe('map')
    await button(wrapper, '閉じる').trigger('click')

    await button(wrapper, 'はじめる').trigger('click')
    await flushPromises()
    const game = () => wrapper.find('main.game')
    expect(game().classes()).toContain('game--map-large')

    await button(wrapper, '風景を大きく').trigger('click')
    expect(game().classes()).not.toContain('game--map-large')
    expect(store.load().wideLayout).toBe('panorama')
    await button(wrapper, '地図を大きく').trigger('click')
    expect(game().classes()).toContain('game--map-large')
    expect(store.load().wideLayout).toBe('map')
    wrapper.unmount()
  })

  it('スマートフォン：「切り替え」では風景と地図を行き来できる。結果が出たら地図、次のラウンドは風景から', async () => {
    const spy = pretendNarrow()
    try {
      const store = memoryDisplaySettingsStore()
      const { wrapper, providers } = mountWithSettings(store)
      await wrapper.find('button[aria-label="設定と遊び方"]').trigger('click')
      expect(wrapper.find('dialog.settings').text()).not.toContain('風景を大きく')
      await wrapper.find('input[name="phone-layout"][value="switch"]').setValue(true)
      expect(store.load().phoneLayout).toBe('switch')
      await button(wrapper, '閉じる').trigger('click')

      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      const game = () => wrapper.find('main.game')
      expect(game().classes()).toContain('game--switch')
      expect(game().classes()).not.toContain('game--show-map')
      expect(wrapper.text()).toContain('地図を開いてピンを置く')
      // PC 用の入れ替えボタンと、iPhone 用の「風景を広げる」は出さない
      expect(wrapper.findAll('button').some((b) => b.text() === '地図を大きく')).toBe(false)
      expect(wrapper.findAll('button').some((b) => b.text() === '風景を広げる')).toBe(false)

      await button(wrapper, '地図を開く').trigger('click')
      expect(game().classes()).toContain('game--show-map')
      const provider = providers[0]!
      provider.placeGuess(provider.shown[0]!)
      await flushPromises()
      await button(wrapper, '風景を見る').trigger('click')
      expect(game().classes()).not.toContain('game--show-map')

      // 回答すると、正解までの線を見せるため地図に切り替わる
      await button(wrapper, '回答する').trigger('click')
      expect(game().classes()).toContain('game--show-map')
      await button(wrapper, '次のラウンドへ').trigger('click')
      await flushPromises()
      expect(game().classes()).not.toContain('game--show-map')

      // 最終結果（ふりかえり）は、いつもの上下の並び
      provider.placeGuess(provider.shown[1]!)
      await flushPromises()
      await button(wrapper, '回答する').trigger('click')
      await button(wrapper, '最終結果へ').trigger('click')
      await flushPromises()
      expect(game().classes()).not.toContain('game--switch')
      wrapper.unmount()
    } finally {
      spy.mockRestore()
    }
  })

  it('標準の配置では、切り替えのボタンを出さない', async () => {
    const spy = pretendNarrow()
    try {
      const { wrapper } = mountWithSettings(memoryDisplaySettingsStore())
      await button(wrapper, 'はじめる').trigger('click')
      await flushPromises()
      expect(wrapper.find('main.game').classes()).not.toContain('game--switch')
      expect(wrapper.findAll('button').some((b) => b.text() === '地図を開く')).toBe(false)
      wrapper.unmount()
    } finally {
      spy.mockRestore()
    }
  })
})
