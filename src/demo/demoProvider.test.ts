// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { DemoMapProvider, latLngToPercent, ratioToLatLng } from './demoProvider'
import { DEMO_BOUNDS, DEMO_SPOTS } from './demoSpots'

const bounds = { north: 36, south: 35, east: 137, west: 136 }

describe('ratioToLatLng と latLngToPercent', () => {
  it('左上・右下・中央を正しく変換する', () => {
    expect(ratioToLatLng(0, 0, bounds)).toEqual({ lat: 36, lng: 136 })
    expect(ratioToLatLng(1, 1, bounds)).toEqual({ lat: 35, lng: 137 })
    expect(ratioToLatLng(0.5, 0.5, bounds)).toEqual({ lat: 35.5, lng: 136.5 })
  })

  it('範囲の外のクリックは端に寄せる', () => {
    expect(ratioToLatLng(-0.2, 1.5, bounds)).toEqual({ lat: 35, lng: 136 })
  })

  it('往復すると元の位置に戻る', () => {
    const point = ratioToLatLng(0.25, 0.75, bounds)
    const { left, top } = latLngToPercent(point, bounds)
    expect(left).toBeCloseTo(25)
    expect(top).toBeCloseTo(75)
  })
})

describe('DEMO_SPOTS', () => {
  it('すべてデモの範囲の中にあり、ID が重複しない', () => {
    for (const spot of DEMO_SPOTS) {
      expect(spot.lat).toBeLessThan(DEMO_BOUNDS.north)
      expect(spot.lat).toBeGreaterThan(DEMO_BOUNDS.south)
      expect(spot.lng).toBeLessThan(DEMO_BOUNDS.east)
      expect(spot.lng).toBeGreaterThan(DEMO_BOUNDS.west)
    }
    expect(new Set(DEMO_SPOTS.map((spot) => spot.id)).size).toBe(DEMO_SPOTS.length)
  })
})

describe('DemoMapProvider', () => {
  async function mounted() {
    const panorama = document.createElement('div')
    const map = document.createElement('div')
    document.body.append(panorama, map)
    const provider = new DemoMapProvider(bounds)
    await provider.mount({ panorama, map })
    const board = map.querySelector<HTMLElement>('.demo-map')!
    board.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
    return { provider, panorama, map, board }
  }

  it('地図をクリックすると回答の位置を知らせ、ピンを1つだけ置く', async () => {
    const { provider, map, board } = await mounted()
    const guesses: unknown[] = []
    provider.onGuess((guess) => guesses.push(guess))

    board.dispatchEvent(new MouseEvent('click', { clientX: 100, clientY: 50 }))
    board.dispatchEvent(new MouseEvent('click', { clientX: 50, clientY: 25 }))

    expect(guesses).toEqual([
      { lat: 35.5, lng: 136.5 },
      { lat: 35.75, lng: 136.25 },
    ])
    expect(map.querySelectorAll('.demo-pin--guess')).toHaveLength(1)
  })

  it('結果を出したあとは、次のラウンドまでピンを動かせない', async () => {
    const { provider, map, board } = await mounted()
    const guesses: unknown[] = []
    provider.onGuess((guess) => guesses.push(guess))

    board.dispatchEvent(new MouseEvent('click', { clientX: 100, clientY: 50 }))
    provider.showResult({ lat: 35.4, lng: 136.4 }, { lat: 35.5, lng: 136.5 })
    board.dispatchEvent(new MouseEvent('click', { clientX: 10, clientY: 10 }))
    expect(guesses).toHaveLength(1)
    expect(map.querySelectorAll('.demo-pin--answer')).toHaveLength(1)

    provider.clearRound()
    expect(map.querySelectorAll('.demo-pin')).toHaveLength(0)
    board.dispatchEvent(new MouseEvent('click', { clientX: 10, clientY: 10 }))
    expect(guesses).toHaveLength(2)
  })

  it('パノラマの代わりに正解の座標を画面に出さない', async () => {
    const { provider, panorama } = await mounted()
    await provider.showPanorama({ id: 'a', regionId: 'r', lat: 35.123, lng: 136.456, enabled: true })
    expect(panorama.textContent).not.toContain('35.123')
    expect(panorama.textContent).not.toContain('136.456')
  })

  it('ふりかえりでは、遊んだラウンドの正解（番号付き）と回答を全部出し、選んだラウンドを目立たせる', async () => {
    const { provider, panorama, map, board } = await mounted()
    const guesses: unknown[] = []
    provider.onGuess((guess) => guesses.push(guess))
    const hues: string[] = []
    for (const id of ['a', 'b']) {
      provider.clearRound()
      await provider.showPanorama({ id, regionId: 'r', lat: 35.4, lng: 136.4, enabled: true })
      hues.push(panorama.querySelector<HTMLElement>('.demo-pano')!.style.getPropertyValue('--demo-hue'))
      provider.showResult({ lat: 35.4, lng: 136.4 }, { lat: 35.5, lng: 136.5 })
    }
    provider.startReview()
    const hue = () => panorama.querySelector<HTMLElement>('.demo-pano')!.style.getPropertyValue('--demo-hue')
    expect([...map.querySelectorAll('.demo-pin--answer')].map((pin) => pin.textContent)).toEqual(['1', '2'])
    expect(map.querySelectorAll('.demo-pin--guess')).toHaveLength(2)
    expect(hue()).toBe(hues[0])

    provider.focusReview(1)
    expect(hue()).toBe(hues[1])
    expect(map.querySelectorAll('.demo-review--muted').length).toBeGreaterThan(0)
    expect(map.querySelector('.demo-pin--answer.demo-review--active')?.textContent).toBe('2')
    provider.showReviewOverview()
    expect(map.querySelectorAll('.demo-review--muted')).toHaveLength(0)

    board.dispatchEvent(new MouseEvent('click', { clientX: 10, clientY: 10 }))
    expect(guesses).toEqual([])
  })

  it('destroy で中身を片付ける', async () => {
    const { provider, panorama, map } = await mounted()
    provider.destroy()
    expect(panorama.childElementCount).toBe(0)
    expect(map.childElementCount).toBe(0)
  })
})
