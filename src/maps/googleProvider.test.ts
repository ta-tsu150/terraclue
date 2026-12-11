// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { LatLng } from '../game/geo'
import type { Spot } from '../game/spots'
import { GoogleMapProvider, MAP_OPTIONS, PANORAMA_OPTIONS, type GoogleLibraries } from './googleProvider'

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
  const created = { maps: [] as FakeMap[], panoramas: [] as FakePanorama[], polylines: [] as FakePolyline[], overlays: [] as FakeOverlay[] }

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
    setPov() {}
    setZoom() {}
    setVisible(visible: boolean) {
      this.visible = visible
    }
    getStatus() {
      return this.status
    }
    getPosition() {
      return this.position ? latLng(this.position) : null
    }
  }

  class FakeService {
    requests: unknown[] = []
    async getPanorama(request: { location: LatLng }) {
      this.requests.push(request)
      const key = `${request.location.lat},${request.location.lng}`
      const entry = panoramas[key]
      if (!entry) throw new Error('ZERO_RESULTS')
      return { data: { location: { pano: entry.pano, latLng: latLng(entry.position) } } }
    }
  }

  class FakePolyline {
    options: { path: LatLng[] }
    map: unknown
    constructor(options: { path: LatLng[]; map: unknown }) {
      this.options = options
      this.map = options.map
      created.polylines.push(this)
    }
    setMap(map: unknown) {
      this.map = map
    }
  }

  class FakeOverlay {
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
    maps: { Map: FakeMap, Polyline: FakePolyline, OverlayView: FakeOverlay },
    streetView: {
      StreetViewPanorama: FakePanorama,
      StreetViewService: FakeService,
      StreetViewSource: { OUTDOOR: 'outdoor' },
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
  const provider = new GoogleMapProvider({ bounds, load, statusTimeoutMs: 50 })
  const targets = { panorama: document.createElement('div'), map: document.createElement('div') }
  await provider.mount(targets)
  return { ...fake, provider, load, targets }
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

  it('mount を2回呼ぶとエラーにする（2つ目の地図で課金されないように）', async () => {
    const { provider, targets } = await setup()
    await expect(provider.mount(targets)).rejects.toThrow('1回だけ')
  })

  it('住所・道路名・ペグマンを出さない設定で作る', async () => {
    const { created } = await setup()
    expect(created.panoramas[0]!.options).toBe(PANORAMA_OPTIONS)
    expect(PANORAMA_OPTIONS).toMatchObject({ addressControl: false, showRoadLabels: false, motionTracking: false })
    expect(created.maps[0]!.options).toBe(MAP_OPTIONS)
    expect(MAP_OPTIONS).toMatchObject({ streetViewControl: false, gestureHandling: 'greedy' })
  })

  it('実際に表示したパノラマの位置を正解として返す', async () => {
    const { provider } = await setup()
    await expect(provider.showPanorama(spot('a', 35.1, 136.1))).resolves.toEqual({ lat: 35.1001, lng: 136.1001 })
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

  it('正解と回答がとても近いときは、寄せすぎない大きさで正解を映す', async () => {
    const { provider, created } = await setup()
    provider.showResult({ lat: 35.1, lng: 136.1 }, { lat: 35.1001, lng: 136.1 })
    expect(created.maps[0]!.zoom).toBe(17)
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
