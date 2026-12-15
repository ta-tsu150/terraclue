import {
  haversineDistanceMeters,
  initialBearingDegrees,
  isInsideArea,
  padBounds,
  signedRingArea,
  type Bounds,
  type LatLng,
} from '../game/geo'
import type { MapProvider } from '../game/provider'
import type { Spot } from '../game/spots'
import { subscribeAuthFailure } from './authFailure'
import { loadMapsLibraries } from './loader'
import './google.css'

export interface GoogleLibraries {
  maps: google.maps.MapsLibrary
  streetView: google.maps.StreetViewLibrary
}

export interface GoogleMapProviderOptions {
  /** 出題地域の範囲。回答用の地図は、ラウンドの始めにこの範囲を映す */
  bounds: Bounds
  /**
   * 出題地域の形（市区町村の境界など）。渡すと、地図でこの外をグレーにし、外には回答できなくする。
   * 省略すると、範囲（bounds）の外も含めてどこにでも回答できる。
   */
  area?: readonly (readonly LatLng[])[]
  /** 境界の線の色（地域のテーマの色）。省略するといつもの橙 */
  outlineColor?: string
  /** Maps JavaScript API の読み込み。テストではフェイクを渡す */
  load?: () => Promise<GoogleLibraries>
  /** 地点の座標から、この半径（m）の中で一番近い屋外のパノラマを探す */
  searchRadiusMeters?: number
  /** パノラマの表示を待つ時間（ms）。過ぎたら表示できなかった扱いにする */
  statusTimeoutMs?: number
  /** キーの認証の失敗（gm_authFailure）を知らせてもらう方法。テストではフェイクを渡す */
  onAuthFailure?: (listener: () => void) => () => void
}

/** キーの認証に失敗したときに、プレイヤーに見せる説明 */
export const AUTH_FAILURE_MESSAGE =
  'Google マップを読み込めませんでした。API キーの設定か、Google Cloud の請求先アカウントに問題があるかもしれません。'

/**
 * 出題用のパノラマの見せ方。住所と道路名は答えになるので出さない。
 * Google のロゴ・著作権表示・規約のリンクは消さない（規約で求められている）。
 * スマートフォンで向きのセンサーの許可を求められないよう、モーション操作は切る。
 * その場から動けないようにする（動けると「ここはどこ？」の前提が崩れる）。
 * 移動の矢印（linksControl）と、道路をクリックして進む操作（clickToGo）を切る。
 * キーボードでの移動はここでは切れないので、GoogleMapProvider でキーを止め、念のためパノラマが変わったら戻す。
 * 見回す（ドラッグで向きを変える）・ズームはできる。
 */
export const PANORAMA_OPTIONS: google.maps.StreetViewPanoramaOptions = {
  addressControl: false,
  showRoadLabels: false,
  linksControl: false,
  clickToGo: false,
  enableCloseButton: false,
  motionTracking: false,
  motionTrackingControl: false,
  fullscreenControl: true,
  visible: false,
}

/**
 * パノラマの中で前後に動くキー。見回す（左右の矢印）・ズーム（+/-）のキーは止めない。
 */
const MOVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S', 'PageUp', 'PageDown'])

/**
 * 回答用の地図。地図の上から Street View を開けると答えが分かり、しかも別に課金されるので、ペグマンは出さない。
 * gestureHandling: 'greedy' で、スマートフォンでも指1本で地図を動かせるようにする（ゲーム中の画面はスクロールしない）。
 */
export const MAP_OPTIONS: google.maps.MapOptions = {
  streetViewControl: false,
  mapTypeControl: false,
  fullscreenControl: false,
  clickableIcons: false,
  gestureHandling: 'greedy',
}

/**
 * 向きを決めていない地点では、パノラマの位置から地点（駅や神社など）の方を向ける。
 * 近すぎると方位がでたらめになるので、そのときは北を向ける。
 */
const FACE_SPOT_MIN_METERS = 10

function headingToward(from: LatLng, spot: LatLng): number {
  return haversineDistanceMeters(from, spot) < FACE_SPOT_MIN_METERS ? 0 : Math.round(initialBearingDegrees(from, spot))
}

const DEFAULT_OUTLINE_COLOR = '#e0562a'

/** 出題範囲の外の見せ方。外を薄いグレーで覆い、境界を差し色（地域のテーマの色）の線で描く */
const OUTSIDE_STYLE: google.maps.PolygonOptions = {
  clickable: false,
  fillColor: '#4a4a4a',
  fillOpacity: 0.38,
  strokeColor: DEFAULT_OUTLINE_COLOR,
  strokeOpacity: 0.9,
  strokeWeight: 2,
}

/** 地図を動かせる範囲は、出題範囲から幅・高さの3割まで（結果で正解と回答を映すのに少し余裕を持たせる） */
const PAN_MARGIN_RATIO = 0.3
/** 外を覆う四角形の広さ。動かせる範囲より十分広くする */
const OUTSIDE_MARGIN_RATIO = 3

/**
 * 外側を覆う多角形の輪。大きな四角形から、出題地域の形をくり抜く。
 * くり抜くには輪の向きを外側と逆にする必要があるので、向きをそろえる。
 */
export function outsidePaths(bounds: Bounds, area: readonly (readonly LatLng[])[]): LatLng[][] {
  const big = padBounds(bounds, OUTSIDE_MARGIN_RATIO)
  const outer: LatLng[] = [
    { lat: big.north, lng: big.west },
    { lat: big.north, lng: big.east },
    { lat: big.south, lng: big.east },
    { lat: big.south, lng: big.west },
  ]
  const outerSign = Math.sign(signedRingArea(outer))
  const holes = area.map((ring) => (Math.sign(signedRingArea(ring)) === outerSign ? [...ring].reverse() : [...ring]))
  return [outer, ...holes]
}

/** 正解と回答が近すぎるとき、地図を寄せすぎないための大きさ */
const CLOSE_RESULT_METERS = 50
const CLOSE_RESULT_ZOOM = 17
const RESULT_PADDING_PX = 48

type PinKind = 'guess' | 'answer'

interface Pin {
  setMap(map: google.maps.Map | null): void
  moveTo(position: LatLng): void
}

/**
 * 地図の上のピン。AdvancedMarkerElement は Map ID（地図管理の設定）が必要で、
 * 旧来の Marker は非推奨なので、OverlayView で小さな丸を描く。
 * OverlayView は API を読み込んだあとでないと継承できないので、読み込み後にクラスを作る。
 */
function definePin(maps: google.maps.MapsLibrary): new (position: LatLng, kind: PinKind) => Pin {
  return class extends maps.OverlayView implements Pin {
    readonly element: HTMLDivElement
    position: LatLng

    constructor(position: LatLng, kind: PinKind) {
      super()
      this.position = position
      this.element = document.createElement('div')
      this.element.className = `map-pin map-pin--${kind}`
      this.element.title = kind === 'guess' ? 'あなたの回答' : '正解'
    }

    override onAdd(): void {
      this.getPanes()?.overlayLayer.append(this.element)
    }

    override draw(): void {
      const point = this.getProjection()?.fromLatLngToDivPixel(this.position)
      if (!point) return
      this.element.style.left = `${point.x}px`
      this.element.style.top = `${point.y}px`
    }

    override onRemove(): void {
      this.element.remove()
    }

    moveTo(position: LatLng): void {
      this.position = position
      this.draw()
    }
  }
}

/**
 * Google Maps Platform（Maps JavaScript API）を使う MapProvider。
 *
 * 費用の約束（provider.ts）のとおり、地図とパノラマは mount で1回ずつだけ作り、
 * ラウンドが変わってもパノラマの中身（setPano）を差し替えるだけにする。
 * パノラマ ID は表示に使うだけで、保存しない。
 */
export class GoogleMapProvider implements MapProvider {
  private readonly bounds: Bounds
  private readonly area: readonly (readonly LatLng[])[] | null
  private outside: google.maps.Polygon | null = null
  private readonly load: () => Promise<GoogleLibraries>
  private readonly searchRadiusMeters: number
  private readonly outlineColor: string
  private readonly statusTimeoutMs: number
  private readonly subscribeAuth: (listener: () => void) => () => void
  private readonly failureListeners = new Set<(error: Error) => void>()
  private stopAuthListener: (() => void) | null = null
  private destroyed = false
  private readonly listeners = new Set<(guess: LatLng) => void>()
  private readonly handles: google.maps.MapsEventListener[] = []

  private libs: GoogleLibraries | null = null
  private map: google.maps.Map | null = null
  private panorama: google.maps.StreetViewPanorama | null = null
  private service: google.maps.StreetViewService | null = null
  private Pin: (new (position: LatLng, kind: PinKind) => Pin) | null = null
  private guessPin: Pin | null = null
  private answerPin: Pin | null = null
  private line: google.maps.Polyline | null = null
  private locked = false
  private targets: { panorama: HTMLElement; map: HTMLElement } | null = null
  /** いまのラウンドで見せているパノラマ。ほかへ動いたら戻す（メモリに置くだけで、保存はしない） */
  private roundPano: string | null = null
  private stopKeyGuard: (() => void) | null = null

  constructor(options: GoogleMapProviderOptions) {
    this.bounds = options.bounds
    this.area = options.area ?? null
    this.load = options.load ?? loadMapsLibraries
    this.searchRadiusMeters = options.searchRadiusMeters ?? 50
    this.outlineColor = options.outlineColor ?? DEFAULT_OUTLINE_COLOR
    this.statusTimeoutMs = options.statusTimeoutMs ?? 8_000
    this.subscribeAuth = options.onAuthFailure ?? subscribeAuthFailure
  }

  async mount(targets: { panorama: HTMLElement; map: HTMLElement }): Promise<void> {
    if (this.map) throw new Error('地図はもう作ってあります。1ゲームで mount は1回だけです')
    if (this.destroyed) throw new Error('片付けたあとの地図は使えません')
    // 認証の失敗は読み込みの途中でも起きるので、読み込む前から聞いておく
    this.stopAuthListener = this.subscribeAuth(() => this.fail(new Error(AUTH_FAILURE_MESSAGE)))
    const libs = await this.load()
    // 読み込みを待つ間にゲームをやめていたら、地図を作らない（作ると課金される）
    if (this.destroyed) return
    this.libs = libs
    this.targets = targets
    this.Pin = definePin(libs.maps)
    this.map = new libs.maps.Map(targets.map, {
      ...MAP_OPTIONS,
      // 出題範囲から大きく離れないようにする（縮小もここまで）
      restriction: { latLngBounds: padBounds(this.bounds, PAN_MARGIN_RATIO), strictBounds: false },
      // ズームを整数に限ると、縦長・横長の欄で範囲がかなり小さく映るので、小数のズームを許す
      isFractionalZoomEnabled: true,
    })
    this.map.fitBounds(this.bounds, 0)
    if (this.area) {
      this.outside = new libs.maps.Polygon({
        ...OUTSIDE_STYLE,
        strokeColor: this.outlineColor,
        map: this.map,
        paths: outsidePaths(this.bounds, this.area),
      })
    }
    const panorama = new libs.streetView.StreetViewPanorama(targets.panorama, PANORAMA_OPTIONS)
    this.panorama = panorama
    this.service = new libs.streetView.StreetViewService()
    // その場から動けないようにする。前後に動くキーは、Google の処理に届く前（キャプチャ）で止める
    const blockMoveKeys = (event: KeyboardEvent) => {
      if (MOVE_KEYS.has(event.key)) {
        event.stopPropagation()
        event.preventDefault()
      }
    }
    targets.panorama.addEventListener('keydown', blockMoveKeys, true)
    this.stopKeyGuard = () => targets.panorama.removeEventListener('keydown', blockMoveKeys, true)
    // それでも別のパノラマへ移ったら、そのラウンドのパノラマに戻す
    this.handles.push(
      panorama.addListener('pano_changed', () => {
        if (this.roundPano && panorama.getPano() !== this.roundPano) panorama.setPano(this.roundPano)
      }),
    )
    this.handles.push(this.map.addListener('click', (event: google.maps.MapMouseEvent) => this.handleClick(event)))
  }

  async showPanorama(spot: Spot): Promise<LatLng> {
    const { libs, panorama, service } = this.requireMounted()
    // 近くに Google 公式の屋外パノラマがなければ reject される（GameSession が次の地点に切り替える）。
    // 利用者が投稿した 360° 写真は、1枚だけで動けなかったり画質がまちまちだったりするので出さない（sources は積集合）
    const { data } = await service.getPanorama({
      location: { lat: spot.lat, lng: spot.lng },
      radius: this.searchRadiusMeters,
      sources: [libs.streetView.StreetViewSource.GOOGLE, libs.streetView.StreetViewSource.OUTDOOR],
      preference: libs.streetView.StreetViewPreference.NEAREST,
    })
    const pano = data.location?.pano
    const found = data.location?.latLng
    if (!pano || !found) throw new Error(`パノラマが見つかりません: ${spot.id}`)
    // 見つかったパノラマが出題地域の外なら使わない（外には回答できないので、正解にできない）
    if (this.area && !isInsideArea({ lat: found.lat(), lng: found.lng() }, this.area)) {
      throw new Error(`パノラマが出題地域の外にあります: ${spot.id}`)
    }
    const heading = spot.heading ?? headingToward({ lat: found.lat(), lng: found.lng() }, spot)

    await this.waitForStatus(panorama, () => {
      this.roundPano = pano
      panorama.setPano(pano)
      panorama.setPov({ heading, pitch: spot.pitch ?? 0 })
      panorama.setZoom(0)
      panorama.setVisible(true)
    })
    if (panorama.getStatus() !== libs.streetView.StreetViewStatus.OK) {
      throw new Error(`パノラマを表示できません: ${spot.id}（${panorama.getStatus()}）`)
    }
    // 採点の正解は、実際に表示したパノラマの位置にする（指定した座標とは少しずれることがある）
    const shown = panorama.getPosition() ?? found
    return { lat: shown.lat(), lng: shown.lng() }
  }

  onGuess(listener: (guess: LatLng) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  onFailure(listener: (error: Error) => void): () => void {
    this.failureListeners.add(listener)
    return () => this.failureListeners.delete(listener)
  }

  showResult(answer: LatLng, guess: LatLng): void {
    const { libs, map } = this.requireMounted()
    this.locked = true
    this.answerPin = new this.Pin!(answer, 'answer')
    this.answerPin.setMap(map)
    this.line = new libs.maps.Polyline({
      map,
      path: [answer, guess],
      clickable: false,
      strokeOpacity: 0,
      // 点線にする（Polyline に点線の指定はないので、短い線を繰り返す）
      icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.9, strokeWeight: 2, scale: 3 }, offset: '0', repeat: '12px' }],
    })
    if (haversineDistanceMeters(answer, guess) < CLOSE_RESULT_METERS) {
      map.setCenter(answer)
      map.setZoom(CLOSE_RESULT_ZOOM)
    } else {
      map.fitBounds(
        {
          north: Math.max(answer.lat, guess.lat),
          south: Math.min(answer.lat, guess.lat),
          east: Math.max(answer.lng, guess.lng),
          west: Math.min(answer.lng, guess.lng),
        },
        RESULT_PADDING_PX,
      )
    }
  }

  clearRound(): void {
    this.removeRoundMarks()
    this.locked = false
    this.map?.fitBounds(this.bounds, 0)
  }

  destroy(): void {
    this.destroyed = true
    this.stopAuthListener?.()
    this.stopAuthListener = null
    this.failureListeners.clear()
    this.listeners.clear()
    for (const handle of this.handles.splice(0)) handle.remove()
    this.stopKeyGuard?.()
    this.stopKeyGuard = null
    this.roundPano = null
    this.removeRoundMarks()
    this.outside?.setMap(null)
    this.outside = null
    this.panorama?.setVisible(false)
    this.targets?.panorama.replaceChildren()
    this.targets?.map.replaceChildren()
    this.targets = null
    this.map = null
    this.panorama = null
    this.service = null
    this.libs = null
  }

  private fail(error: Error): void {
    for (const listener of [...this.failureListeners]) listener(error)
  }

  private handleClick(event: google.maps.MapMouseEvent): void {
    if (this.locked || !this.map || !event.latLng) return
    const guess = { lat: event.latLng.lat(), lng: event.latLng.lng() }
    // 出題範囲の外（グレーのところ）には回答できない
    if (this.area && !isInsideArea(guess, this.area)) return
    if (this.guessPin) {
      this.guessPin.moveTo(guess)
    } else {
      this.guessPin = new this.Pin!(guess, 'guess')
      this.guessPin.setMap(this.map)
    }
    for (const listener of this.listeners) listener(guess)
  }

  private removeRoundMarks(): void {
    this.guessPin?.setMap(null)
    this.answerPin?.setMap(null)
    this.line?.setMap(null)
    this.guessPin = null
    this.answerPin = null
    this.line = null
  }

  /** change を実行し、パノラマの状態が決まる（status_changed）まで待つ。決まらなければ打ち切る */
  private waitForStatus(panorama: google.maps.StreetViewPanorama, change: () => void): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        handle.remove()
        reject(new Error(`パノラマが ${this.statusTimeoutMs / 1000} 秒以内に表示されませんでした`))
      }, this.statusTimeoutMs)
      const handle = panorama.addListener('status_changed', () => {
        clearTimeout(timer)
        handle.remove()
        resolve()
      })
      change()
    })
  }

  private requireMounted() {
    if (!this.libs || !this.map || !this.panorama || !this.service || !this.Pin) {
      throw new Error('先に mount を呼んでください')
    }
    return { libs: this.libs, map: this.map, panorama: this.panorama, service: this.service }
  }
}
