import type { LatLng } from '../game/geo'
import type { MapProvider } from '../game/provider'
import type { Spot } from '../game/spots'
import './demo.css'

/** デモ用の地図が表す範囲 */
export interface Bounds {
  north: number
  south: number
  east: number
  west: number
}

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
    const pano = this.panoramaEl?.querySelector<HTMLElement>('.demo-pano')
    if (pano) pano.style.setProperty('--demo-hue', String(hueOf(spot.id)))
    return { lat: spot.lat, lng: spot.lng }
  }

  onGuess(listener: (guess: LatLng) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  showResult(answer: LatLng, guess: LatLng): void {
    if (!this.layer) return
    this.locked = true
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
    this.layer.append(svg, this.createPin(answer, 'answer'))
  }

  clearRound(): void {
    this.layer?.replaceChildren()
    this.locked = false
  }

  destroy(): void {
    this.listeners.clear()
    this.mapEl?.querySelector<HTMLElement>('.demo-map')?.removeEventListener('click', this.handleClick)
    this.panoramaEl?.replaceChildren()
    this.mapEl?.replaceChildren()
    this.panoramaEl = null
    this.mapEl = null
    this.layer = null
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

  private createPin(point: LatLng, kind: 'guess' | 'answer'): HTMLElement {
    const { left, top } = latLngToPercent(point, this.bounds)
    const pin = document.createElement('div')
    pin.className = `demo-pin demo-pin--${kind}`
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
