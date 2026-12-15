import type { Bounds, LatLng } from '../game/geo'
import type { MapProvider } from '../game/provider'
import type { Spot } from '../game/spots'
import './demo.css'

/** 地図の要素の中でクリックした位置（左上が 0、右下が 1 の割合）を緯度経度に直す */
export function ratioToLatLng(xRatio: number, yRatio: number, bounds: Bounds): LatLng {
  const x = Math.min(Math.max(xRatio, 0), 1)
  const y = Math.min(Math.max(yRatio, 0), 1)
  return {
    lat: bounds.north - y * (bounds.north - bounds.south),
    lng: bounds.west + x * (bounds.east - bounds.west),
  }
}

/** 緯度経度を、地図の要素の中の位置（%）に直す。ピンや線を置くのに使う */
export function latLngToPercent(point: LatLng, bounds: Bounds): { left: number; top: number } {
  return {
    left: ((point.lng - bounds.west) / (bounds.east - bounds.west)) * 100,
    top: ((bounds.north - point.lat) / (bounds.north - bounds.south)) * 100,
  }
}

const SVG_NS = 'http://www.w3.org/2000/svg'

/**
 * Google に通信しない MapProvider。API キーなしで画面の流れを確かめるために使う。
 * パノラマの代わりに色の付いた板を出し、地図の代わりに方眼の板を出す。
 * 正解の位置は画面に出さない（デモでも当てる遊びとして成り立つように）。
 */
export class DemoMapProvider implements MapProvider {
  private readonly bounds: Bounds
  private readonly listeners = new Set<(guess: LatLng) => void>()
  private panoramaEl: HTMLElement | null = null
  private mapEl: HTMLElement | null = null
  private layer: HTMLElement | null = null
  private locked = false
  /** 今のラウンドの板の色 */
  private currentHue = 0
  /** 遊んだラウンド（ふりかえりで使う） */
  private readonly played: { answer: LatLng; guess: LatLng; hue: number }[] = []
  private reviewPins: HTMLElement[][] = []

  constructor(bounds: Bounds) {
    this.bounds = bounds
  }

  async mount(targets: { panorama: HTMLElement; map: HTMLElement }): Promise<void> {
    this.panoramaEl = targets.panorama
    this.mapEl = targets.map

    const pano = document.createElement('div')
    pano.className = 'demo-pano'
    pano.innerHTML = '<p class="demo-pano__label">デモ表示</p><p class="demo-pano__note">ここに Street View が入ります</p>'
    targets.panorama.replaceChildren(pano)

    const map = document.createElement('div')
    map.className = 'demo-map'
    map.setAttribute('role', 'application')
    map.setAttribute('aria-label', '回答用の地図（デモ）。クリックした場所にピンを置く')
    this.layer = document.createElement('div')
    this.layer.className = 'demo-map__layer'
    map.append(this.layer)
    map.addEventListener('click', this.handleClick)
    targets.map.replaceChildren(map)
  }

  async showPanorama(spot: Spot): Promise<LatLng> {
    this.currentHue = hueOf(spot.id)
    this.setHue(this.currentHue)
    return { lat: spot.lat, lng: spot.lng }
  }

  onGuess(listener: (guess: LatLng) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  showResult(answer: LatLng, guess: LatLng): void {
    if (!this.layer) return
    this.locked = true
    this.played.push({ answer, guess, hue: this.currentHue })
    this.layer.append(this.createLine(answer, guess), this.createPin(answer, 'answer'))
  }

  clearRound(): void {
    this.layer?.replaceChildren()
    this.reviewPins = []
    this.locked = false
  }

  startReview(): void {
    if (!this.layer) return
    this.locked = true
    this.layer.replaceChildren()
    this.reviewPins = this.played.map((round, index) => {
      const line = this.createLine(round.answer, round.guess)
      const guess = this.createPin(round.guess, 'guess')
      const answer = this.createPin(round.answer, 'answer', String(index + 1))
      this.layer!.append(line, guess, answer)
      return [line as unknown as HTMLElement, guess, answer]
    })
    if (this.played[0]) this.setHue(this.played[0].hue)
  }

  focusReview(index: number): void {
    const round = this.played[index]
    if (!round) throw new Error(`ラウンド ${index + 1} はありません`)
    this.setHue(round.hue)
    this.reviewPins.forEach((elements, i) => {
      for (const element of elements) {
        element.classList.toggle('demo-review--active', i === index)
        element.classList.toggle('demo-review--muted', i !== index)
      }
    })
  }

  showReviewOverview(): void {
    for (const element of this.reviewPins.flat()) {
      element.classList.remove('demo-review--active', 'demo-review--muted')
    }
  }

  destroy(): void {
    this.listeners.clear()
    this.mapEl?.querySelector<HTMLElement>('.demo-map')?.removeEventListener('click', this.handleClick)
    this.panoramaEl?.replaceChildren()
    this.mapEl?.replaceChildren()
    this.panoramaEl = null
    this.mapEl = null
    this.layer = null
    this.reviewPins = []
  }

  private setHue(hue: number): void {
    this.panoramaEl?.querySelector<HTMLElement>('.demo-pano')?.style.setProperty('--demo-hue', String(hue))
  }

  private createLine(answer: LatLng, guess: LatLng): SVGSVGElement {
    const a = latLngToPercent(answer, this.bounds)
    const g = latLngToPercent(guess, this.bounds)
    const svg = document.createElementNS(SVG_NS, 'svg')
    svg.setAttribute('class', 'demo-map__line')
    svg.setAttribute('viewBox', '0 0 100 100')
    svg.setAttribute('preserveAspectRatio', 'none')
    const line = document.createElementNS(SVG_NS, 'line')
    line.setAttribute('x1', String(a.left))
    line.setAttribute('y1', String(a.top))
    line.setAttribute('x2', String(g.left))
    line.setAttribute('y2', String(g.top))
    line.setAttribute('vector-effect', 'non-scaling-stroke')
    svg.append(line)
    return svg
  }

  private readonly handleClick = (event: MouseEvent): void => {
    if (this.locked || !this.layer) return
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const guess = ratioToLatLng(
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height,
      this.bounds,
    )
    this.layer.querySelector('.demo-pin--guess')?.remove()
    this.layer.append(this.createPin(guess, 'guess'))
    for (const listener of this.listeners) listener(guess)
  }

  private createPin(point: LatLng, kind: 'guess' | 'answer', label?: string): HTMLElement {
    const { left, top } = latLngToPercent(point, this.bounds)
    const pin = document.createElement('div')
    pin.className = `demo-pin demo-pin--${kind}`
    if (label) {
      pin.classList.add('demo-pin--numbered')
      pin.textContent = label
    }
    pin.style.left = `${left}%`
    pin.style.top = `${top}%`
    pin.title = kind === 'guess' ? 'あなたの回答' : '正解'
    return pin
  }
}

/** 地点ごとにパノラマの代わりの板の色を変え、ラウンドが変わったことを分かるようにする */
function hueOf(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 360
  return hash
}
