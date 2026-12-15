// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { LatLng } from '../game/geo'
import { GameSession } from '../game/session'
import type { Spot } from '../game/spots'
import { createAuthFailureHub } from './authFailure'
import { signedRingArea } from '../game/geo'
import { AUTH_FAILURE_MESSAGE, GoogleMapProvider, googleMapsPanoramaUrl, MAP_OPTIONS, outsidePaths, PANORAMA_OPTIONS, type GoogleLibraries } from './googleProvider'

/**
 * Maps JavaScript API のフェイク。通信せず、作られたインスタンスと呼ばれた操作を記録する。
 * 実物の動き（課金の数え方を含む）は、関門2で実際の API を使って確かめる。
 */
type Listener = (...args: unknown[]) => void

class FakeEvents {
  listeners = new Map<string, Set<Listener>>()
  addListener(name: string, listener: Listener) {
    const set = this.listeners.get(name) ?? new Set()
    set.add(listener)
    this.listeners.set(name, set)
    return { remove: () => set.delete(listener) }
  }
  trigger(name: string, ...args: unknown[]) {
    for (const listener of [...(this.listeners.get(name) ?? [])]) listener(...args)
  }
}

const latLng = (point: LatLng) => ({ lat: () => point.lat, lng: () => point.lng })

function createFakeGoogle(panoramas: Record<string, { pano: string; position: LatLng }>) {
  const created = { maps: [] as FakeMap[], panoramas: [] as FakePanorama[], polylines: [] as FakePolyline[], overlays: [] as FakeOverlay[], services: [] as FakeService[], polygons: [] as FakePolygon[] }

  class FakeMap extends FakeEvents {
    element: HTMLElement
    options: unknown
    fitBoundsCalls: unknown[] = []
    center: unknown = null
    zoom: number | null = null
    constructor(element: HTMLElement, options: unknown) {
      super()
      this.element = element
      this.options = options
      created.maps.push(this)
    }
    fitBounds(bounds: unknown) {
      this.fitBoundsCalls.push(bounds)
    }
    setCenter(center: unknown) {
      this.center = center
    }
    setZoom(zoom: number) {
      this.zoom = zoom
    }
  }

  class FakePanorama extends FakeEvents {
    options: unknown
    pano: string | null = null
    status = 'UNKNOWN'
    position: LatLng | null = null
    visible = false
    /** false にすると、setPano しても status_changed が来ない（タイムアウトの確認用） */
    respond = true
    constructor(_element: HTMLElement, options: unknown) {
      super()
      this.options = options
      created.panoramas.push(this)
    }
    setPano(pano: string) {
      this.pano = pano
      const entry = Object.values(panoramas).find((p) => p.pano === pano)
      this.status = entry ? 'OK' : 'ZERO_RESULTS'
      this.position = entry?.position ?? null
      if (this.respond) queueMicrotask(() => this.trigger('status_changed'))
    }
    pov: { heading: number; pitch: number } | null = null
    setPov(pov: { heading: number; pitch: number }) {
      this.pov = pov
    }
    optionChanges: unknown[] = []
    setOptions(options: unknown) {
      this.optionChanges.push(options)
    }
    setZoom() {}
    setVisible(visible: boolean) {
      this.visible = visible
    }
    getStatus() {
      return this.status
    }
    getPano() {
      return this.pano
    }
    getPosition() {
      return this.position ? latLng(this.position) : null
    }
  }

  class FakeService {
    requests: unknown[] = []
    constructor() {
      created.services.push(this)
    }
    async getPanorama(request: { location: LatLng }) {
      this.requests.push(request)
      const key = `${request.location.lat},${request.location.lng}`
      const entry = panoramas[key]
      if (!entry) throw new Error('ZERO_RESULTS')
      return { data: { location: { pano: entry.pano, latLng: latLng(entry.position) } } }
    }
  }

  class FakePolyline {
    options: { path: LatLng[]; icons?: { icon: { strokeOpacity: number } }[] }
    map: unknown
    constructor(options: { path: LatLng[]; map: unknown }) {
      this.options = options
      this.map = options.map
      created.polylines.push(this)
    }
    setOptions(options: object) {
      this.options = { ...this.options, ...options }
    }
    setMap(map: unknown) {
      this.map = map
    }
  }

  class FakePolygon {
    options: { paths: LatLng[][]; clickable: boolean; strokeColor?: string }
    map: unknown
    constructor(options: { paths: LatLng[][]; clickable: boolean; strokeColor?: string; map: unknown }) {
      this.options = options
      this.map = options.map
      created.polygons.push(this)
    }
    setMap(map: unknown) {
      this.map = map
    }
  }

  class FakeOverlay {
    element?: HTMLElement
    map: unknown = null
    constructor() {
      created.overlays.push(this)
    }
    setMap(map: unknown) {
      this.map = map
    }
    getPanes() {
      return null
    }
    getProjection() {
      return null
    }
  }

  const libs = {
    maps: { Map: FakeMap, Polyline: FakePolyline, Polygon: FakePolygon, OverlayView: FakeOverlay },
    streetView: {
      StreetViewPanorama: FakePanorama,
      StreetViewService: FakeService,
      StreetViewSource: { GOOGLE: 'google', OUTDOOR: 'outdoor' },
      StreetViewPreference: { NEAREST: 'nearest' },
      StreetViewStatus: { OK: 'OK' },
    },
  } as unknown as GoogleLibraries

  return { libs, created }
}

const bounds = { north: 36, south: 35, east: 137, west: 136 }
const spot = (id: string, lat: number, lng: number): Spot => ({ id, regionId: 'r', lat, lng, enabled: true })

async function setup() {
  const fake = createFakeGoogle({
    '35.1,136.1': { pano: 'p1', position: { lat: 35.1001, lng: 136.1001 } },
    '35.2,136.2': { pano: 'p2', position: { lat: 35.2, lng: 136.2 } },
  })
  const load = vi.fn(async () => fake.libs)
  const authFailure = createAuthFailureHub()
  const provider = new GoogleMapProvider({ bounds, load, statusTimeoutMs: 50, onAuthFailure: authFailure.subscribe })
  const targets = { panorama: document.createElement('div'), map: document.createElement('div') }
  await provider.mount(targets)
  return { ...fake, provider, load, targets, authFailure }
}

const click = (point: LatLng) => ({ latLng: latLng(point) })

describe('GoogleMapProvider', () => {
  it('地図とパノラマを1つずつだけ作り、ラウンドが変わっても作り直さない', async () => {
    const { provider, created, load } = await setup()
    await provider.showPanorama(spot('a', 35.1, 136.1))
    provider.clearRound()
    await provider.showPanorama(spot('b', 35.2, 136.2))
    expect(load).toHaveBeenCalledTimes(1)
    expect(created.maps).toHaveLength(1)
    expect(created.panoramas).toHaveLength(1)
    expect(created.panoramas[0]!.pano).toBe('p2')
  })

  it('5ラウンド遊び切っても、地図とパノラマは1つずつ（パノラマのない地点を飛ばしても増えない）', async () => {
    // 6地点のうち s2 だけパノラマがない。5ラウンドなので、ちょうど s2 を飛ばして使い切る
    const spots = Array.from({ length: 6 }, (_, i) => spot(`s${i + 1}`, 35 + (i + 1) / 10, 136 + (i + 1) / 10))
    const panoramas = Object.fromEntries(
      spots
        .filter((s) => s.id !== 's2')
        .map((s) => [`${s.lat},${s.lng}`, { pano: `p-${s.id}`, position: { lat: s.lat, lng: s.lng } }]),
    )
    const fake = createFakeGoogle(panoramas)
    const load = vi.fn(async () => fake.libs)
    const provider = new GoogleMapProvider({ bounds, load, statusTimeoutMs: 50, onAuthFailure: () => () => {} })
    await provider.mount({ panorama: document.createElement('div'), map: document.createElement('div') })
    const session = new GameSession(provider, spots, { rounds: 5, random: () => 0 })

    for (let round = 1; round <= 5; round += 1) {
      await session.startRound()
      fake.created.maps[0]!.trigger('click', click({ lat: 35.5, lng: 136.5 }))
      session.confirmGuess()
    }
    expect(session.isFinished).toBe(true)
    expect(session.results.map((result) => result.spotId)).not.toContain('s2')
    expect(load).toHaveBeenCalledTimes(1)
    expect(fake.created.maps).toHaveLength(1)
    expect(fake.created.panoramas).toHaveLength(1)
    session.destroy()
  })

  it('mount を2回呼ぶとエラーにする（2つ目の地図で課金されないように）', async () => {
    const { provider, targets } = await setup()
    await expect(provider.mount(targets)).rejects.toThrow('1回だけ')
  })

  it('ラウンドの途中で別のパノラマへ移ったら、そのラウンドのパノラマに戻す', async () => {
    const { provider, created } = await setup()
    await provider.showPanorama(spot('a', 35.1, 136.1))
    const panorama = created.panoramas[0]!
    panorama.pano = 'somewhere-else'
    panorama.trigger('pano_changed')
    expect(panorama.pano).toBe('p1')
    // 次のラウンドのパノラマに切り替えるのは戻さない
    provider.clearRound()
    await provider.showPanorama(spot('b', 35.2, 136.2))
    panorama.trigger('pano_changed')
    expect(panorama.pano).toBe('p2')
  })

  it('前後に動くキーはパノラマに届かない。見回すキーは届く', async () => {
    const { provider, targets } = await setup()
    const inner = document.createElement('div')
    targets.panorama.appendChild(inner)
    const reached: string[] = []
    inner.addEventListener('keydown', (event) => reached.push(event.key))
    for (const key of ['ArrowUp', 'ArrowDown', 'w', 'S', 'ArrowLeft', 'ArrowRight', '+']) {
      inner.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    }
    expect(reached).toEqual(['ArrowLeft', 'ArrowRight', '+'])
    // destroy したら止めるのもやめる
    provider.destroy()
    inner.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    expect(reached).toContain('ArrowUp')
  })

  it('住所・道路名・ペグマンを出さず、パノラマの中を動けない設定で作る', async () => {
    const { created } = await setup()
    expect(created.panoramas[0]!.options).toBe(PANORAMA_OPTIONS)
    expect(PANORAMA_OPTIONS).toMatchObject({ addressControl: false, showRoadLabels: false, motionTracking: false })
    // その場から動けない（移動の矢印・クリックで進む操作を切る）
    expect(PANORAMA_OPTIONS).toMatchObject({ linksControl: false, clickToGo: false })
    expect(created.maps[0]!.options).toMatchObject(MAP_OPTIONS)
    expect(MAP_OPTIONS).toMatchObject({ streetViewControl: false, gestureHandling: 'greedy' })
  })

  it('実際に表示したパノラマの位置を正解として返す', async () => {
    const { provider } = await setup()
    await expect(provider.showPanorama(spot('a', 35.1, 136.1))).resolves.toEqual({ lat: 35.1001, lng: 136.1001 })
  })

  it('向きを決めていない地点では、パノラマの位置から地点の方を向く', async () => {
    const { provider, created } = await setup()
    // パノラマ p1 は地点の北東約14m にあるので、南西（約219度）を向く
    await provider.showPanorama(spot('a', 35.1, 136.1))
    expect(created.panoramas[0]!.pov!.heading).toBeGreaterThan(210)
    expect(created.panoramas[0]!.pov!.heading).toBeLessThan(230)
    // パノラマと地点がほぼ同じ位置なら北を向く。向きを決めてある地点はそれに従う
    await provider.showPanorama(spot('b', 35.2, 136.2))
    expect(created.panoramas[0]!.pov!.heading).toBe(0)
    await provider.showPanorama({ ...spot('b', 35.2, 136.2), heading: 90 })
    expect(created.panoramas[0]!.pov!.heading).toBe(90)
  })

  it('Google 公式の屋外パノラマだけを探す', async () => {
    const { provider, created } = await setup()
    await provider.showPanorama(spot('a', 35.1, 136.1))
    // 利用者が投稿した 360° 写真は出さない（sources は積集合で評価される）
    expect(created.services[0]!.requests[0]).toMatchObject({ sources: ['google', 'outdoor'] })
  })

  it('近くにパノラマがない地点は reject する', async () => {
    const { provider } = await setup()
    await expect(provider.showPanorama(spot('none', 35.5, 136.5))).rejects.toThrow()
  })

  it('パノラマが決まった時間内に表示されなければ reject する', async () => {
    const { provider, created } = await setup()
    created.panoramas[0]!.respond = false
    await expect(provider.showPanorama(spot('a', 35.1, 136.1))).rejects.toThrow('表示されませんでした')
  })

  it('地図のクリックで回答を知らせ、ピンは1つを動かす', async () => {
    const { provider, created } = await setup()
    const guesses: LatLng[] = []
    provider.onGuess((guess) => guesses.push(guess))
    await provider.showPanorama(spot('a', 35.1, 136.1))

    created.maps[0]!.trigger('click', click({ lat: 35.3, lng: 136.3 }))
    created.maps[0]!.trigger('click', click({ lat: 35.4, lng: 136.4 }))
    expect(guesses).toEqual([
      { lat: 35.3, lng: 136.3 },
      { lat: 35.4, lng: 136.4 },
    ])
    expect(created.overlays).toHaveLength(1)
  })

  it('結果を出すと、正解のピンと線を描き、次のラウンドまでピンを動かせない', async () => {
    const { provider, created } = await setup()
    const guesses: LatLng[] = []
    provider.onGuess((guess) => guesses.push(guess))
    const map = created.maps[0]!

    map.trigger('click', click({ lat: 35.3, lng: 136.3 }))
    provider.showResult({ lat: 35.1, lng: 136.1 }, { lat: 35.3, lng: 136.3 })
    expect(created.overlays).toHaveLength(2)
    expect(created.polylines[0]!.options.path).toEqual([
      { lat: 35.1, lng: 136.1 },
      { lat: 35.3, lng: 136.3 },
    ])
    map.trigger('click', click({ lat: 35.9, lng: 136.9 }))
    expect(guesses).toHaveLength(1)

    provider.clearRound()
    expect(created.overlays.every((overlay) => overlay.map === null)).toBe(true)
    expect(created.polylines[0]!.map).toBeNull()
    map.trigger('click', click({ lat: 35.9, lng: 136.9 }))
    expect(guesses).toHaveLength(2)
    // ラウンドの始めには、出題地域の範囲を映し直す
    expect(map.fitBoundsCalls.at(-1)).toEqual(bounds)
  })

  it('正解の場所の、Google マップのストリートビューへのリンクを作る', () => {
    expect(googleMapsPanoramaUrl({ lat: 35.01234567, lng: 136.6 })).toBe(
      'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=35.012346,136.600000',
    )
  })

  describe('ふりかえり', () => {
    const answers = [
      { answer: { lat: 35.1001, lng: 136.1001 }, guess: { lat: 35.3, lng: 136.3 } },
      { answer: { lat: 35.2, lng: 136.2 }, guess: { lat: 35.25, lng: 136.1 } },
    ]

    async function playTwoRounds() {
      const context = await setup()
      const { provider, created } = context
      const povs: unknown[] = []
      for (const [i, s] of [spot('a', 35.1, 136.1), spot('b', 35.2, 136.2)].entries()) {
        provider.clearRound()
        await provider.showPanorama(s)
        povs.push(created.panoramas[0]!.pov)
        provider.showResult(answers[i]!.answer, answers[i]!.guess)
      }
      return { ...context, povs }
    }

    it('遊んだラウンドの正解（番号付き）と回答を全部描き、全体を映して、1ラウンド目の風景に戻す。作り直さない', async () => {
      const { provider, created } = await playTwoRounds()
      const map = created.maps[0]!
      const panorama = created.panoramas[0]!
      provider.startReview()
      const shown = created.overlays.filter((overlay) => overlay.map === map)
      expect(shown).toHaveLength(4)
      expect(shown.map((overlay) => overlay.element?.textContent)).toEqual(['', '1', '', '2'])
      expect(created.polylines.filter((line) => line.map === map).map((line) => line.options.path)).toEqual(
        answers.map((round) => [round.answer, round.guess]),
      )
      expect(map.fitBoundsCalls.at(-1)).toEqual({ north: 35.3, south: 35.1001, east: 136.3, west: 136.1 })
      expect(panorama.pano).toBe('p1')
      expect(created.maps).toHaveLength(1)
      expect(created.panoramas).toHaveLength(1)
    })

    it('ラウンドを選ぶと、その風景と向きに戻し、地図をそのラウンドに寄せて、ほかを薄くする', async () => {
      const { provider, created, povs } = await playTwoRounds()
      provider.startReview()
      const panorama = created.panoramas[0]!
      expect(panorama.pov).toEqual(povs[0])
      panorama.setPov({ heading: 123, pitch: 4 })
      provider.focusReview(1)
      expect(panorama.pano).toBe('p2')
      expect(panorama.pov).toEqual(povs[1])
      const map = created.maps[0]!
      expect(map.fitBoundsCalls.at(-1)).toEqual({ north: 35.25, south: 35.2, east: 136.2, west: 136.1 })
      const pins = created.overlays.filter((overlay) => overlay.map === map).map((overlay) => overlay.element!.className)
      expect(pins.filter((name) => name.includes('map-pin--muted'))).toHaveLength(2)
      expect(pins.filter((name) => name.includes('map-pin--active'))).toHaveLength(2)
      expect(() => provider.focusReview(2)).toThrow()

      // 全体に戻すと、薄くしたのも戻す
      provider.showReviewOverview()
      expect(created.overlays.some((overlay) => overlay.element?.className.includes('map-pin--muted'))).toBe(false)
      expect(map.fitBoundsCalls.at(-1)).toEqual({ north: 35.3, south: 35.1001, east: 136.3, west: 136.1 })
    })

    it('ふりかえりでも風景の中は動けない（見ているラウンドのパノラマに戻す・動くキーを止める）。地図にピンは置けない', async () => {
      const { provider, created, targets } = await playTwoRounds()
      const guesses: LatLng[] = []
      provider.onGuess((guess) => guesses.push(guess))
      provider.startReview()
      const panorama = created.panoramas[0]!
      // 移動の操作は切ったまま
      expect(panorama.optionChanges).toEqual([])
      panorama.pano = 'next-door'
      panorama.trigger('pano_changed')
      expect(panorama.pano).toBe('p1')
      // 別のラウンドを選んだら、そのラウンドのパノラマに戻す
      provider.focusReview(1)
      panorama.trigger('pano_changed')
      expect(panorama.pano).toBe('p2')
      panorama.pano = 'next-door'
      panorama.trigger('pano_changed')
      expect(panorama.pano).toBe('p2')
      const inner = document.createElement('div')
      targets.panorama.appendChild(inner)
      const reached: string[] = []
      inner.addEventListener('keydown', (event) => reached.push(event.key))
      inner.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
      inner.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
      expect(reached).toEqual(['ArrowLeft'])
      created.maps[0]!.trigger('click', click({ lat: 35.5, lng: 136.5 }))
      expect(guesses).toEqual([])
    })
  })

  it('正解と回答がとても近いときは、寄せすぎない大きさで正解を映す', async () => {
    const { provider, created } = await setup()
    provider.showResult({ lat: 35.1, lng: 136.1 }, { lat: 35.1001, lng: 136.1 })
    expect(created.maps[0]!.zoom).toBe(17)
  })

  it('キーの認証に失敗したら、続けられない失敗として知らせる', async () => {
    const { provider, authFailure } = await setup()
    const errors: Error[] = []
    provider.onFailure((error) => errors.push(error))
    authFailure.notify()
    expect(errors).toHaveLength(1)
    expect(errors[0]!.message).toBe(AUTH_FAILURE_MESSAGE)

    // 片付けたあとは知らせない
    provider.destroy()
    authFailure.notify()
    expect(errors).toHaveLength(1)
  })

  it('読み込みを待つ間にやめたら、地図もパノラマも作らない', async () => {
    const fake = createFakeGoogle({})
    let finishLoading: (libs: GoogleLibraries) => void = () => {}
    const load = () => new Promise<GoogleLibraries>((resolve) => (finishLoading = resolve))
    const provider = new GoogleMapProvider({ bounds, load, onAuthFailure: () => () => {} })
    const mounting = provider.mount({ panorama: document.createElement('div'), map: document.createElement('div') })
    provider.destroy()
    finishLoading(fake.libs)
    await mounting
    expect(fake.created.maps).toHaveLength(0)
    expect(fake.created.panoramas).toHaveLength(0)
  })

  it('境界の線は、渡した色（地域のテーマの色）で描く', async () => {
    const fake = createFakeGoogle({})
    const area = [[{ lat: 35, lng: 136 }, { lat: 35, lng: 137 }, { lat: 36, lng: 136 }]]
    const provider = new GoogleMapProvider({
      bounds,
      area,
      outlineColor: '#1f74b0',
      load: async () => fake.libs,
      onAuthFailure: () => () => {},
    })
    await provider.mount({ panorama: document.createElement('div'), map: document.createElement('div') })
    expect(fake.created.polygons[0]!.options.strokeColor).toBe('#1f74b0')
  })

  it('出題地域の形を渡すと、外をグレーで覆い、外には回答できない', async () => {
    const fake = createFakeGoogle({})
    // 範囲の左下の三角形だけが出題地域
    const area = [[
      { lat: 35, lng: 136 },
      { lat: 35, lng: 137 },
      { lat: 36, lng: 136 },
    ]]
    const provider = new GoogleMapProvider({ bounds, area, load: async () => fake.libs, onAuthFailure: () => () => {} })
    await provider.mount({ panorama: document.createElement('div'), map: document.createElement('div') })
    const guesses: LatLng[] = []
    provider.onGuess((guess) => guesses.push(guess))

    const outside = fake.created.polygons[0]!
    expect(outside.options.clickable).toBe(false)
    // 線の色を渡さなければ、いつもの橙
    expect(outside.options.strokeColor).toBe('#e0562a')
    // 大きな四角形と、くり抜く出題地域の2つの輪
    expect(outside.options.paths).toHaveLength(2)

    const map = fake.created.maps[0]!
    map.trigger('click', click({ lat: 35.9, lng: 136.9 }))
    expect(guesses).toHaveLength(0)
    map.trigger('click', click({ lat: 35.1, lng: 136.1 }))
    expect(guesses).toEqual([{ lat: 35.1, lng: 136.1 }])

    provider.destroy()
    expect(outside.map).toBeNull()
  })

  it('見つかったパノラマが出題地域の外なら、その地点は使わない', async () => {
    const fake = createFakeGoogle({
      '35.1,136.1': { pano: 'in', position: { lat: 35.1, lng: 136.1 } },
      '35.45,136.45': { pano: 'out', position: { lat: 35.55, lng: 136.55 } },
    })
    const area = [[
      { lat: 35, lng: 136 },
      { lat: 35, lng: 137 },
      { lat: 36, lng: 136 },
    ]]
    const provider = new GoogleMapProvider({ bounds, area, load: async () => fake.libs, onAuthFailure: () => () => {} })
    await provider.mount({ panorama: document.createElement('div'), map: document.createElement('div') })
    await expect(provider.showPanorama(spot('a', 35.1, 136.1))).resolves.toEqual({ lat: 35.1, lng: 136.1 })
    await expect(provider.showPanorama(spot('b', 35.45, 136.45))).rejects.toThrow('出題地域の外')
  })

  it('地図は出題範囲の近くだけ動かせて、小数のズームを使う', async () => {
    const { created } = await setup()
    expect(created.maps[0]!.options).toMatchObject({
      restriction: { latLngBounds: { north: 36.3, south: 34.7, east: 137.3, west: 135.7 }, strictBounds: false },
      isFractionalZoomEnabled: true,
    })
  })

  it('外を覆う輪は、出題地域の輪の向きにかかわらず、外側と逆向きにする', () => {
    const ring = [
      { lat: 35, lng: 136 },
      { lat: 35, lng: 137 },
      { lat: 36, lng: 136 },
    ]
    for (const area of [[ring], [[...ring].reverse()]]) {
      const [outer, hole] = outsidePaths(bounds, area)
      expect(Math.sign(signedRingArea(outer!))).toBe(-Math.sign(signedRingArea(hole!)))
    }
  })

  it('destroy のあとはクリックを知らせない', async () => {
    const { provider, created } = await setup()
    const guesses: LatLng[] = []
    provider.onGuess((guess) => guesses.push(guess))
    provider.destroy()
    created.maps[0]!.trigger('click', click({ lat: 35.3, lng: 136.3 }))
    expect(guesses).toHaveLength(0)
    expect(created.panoramas[0]!.visible).toBe(false)
  })
})
