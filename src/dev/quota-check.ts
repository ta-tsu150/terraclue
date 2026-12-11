// quota-check.html 用。Phase 0 調査レポートの「公開前の関門」（手順6・7）を実測する。
// vite build の入力は index.html だけなので、このページは本番に含まれない。
import { loadMapsLibraries } from '../maps/loader'

// 試験用の地点。出題データではなく、Street View がある公共の場所を適当に選んだもの。
// 座標はおおよそでよい（getPanorama が半径内の最寄りのパノラマを探す。この呼び出しは課金されない）。
const SPOTS: readonly google.maps.LatLngLiteral[] = [
  { lat: 35.6812, lng: 139.7671 }, // 東京駅
  { lat: 35.1709, lng: 136.8815 }, // 名古屋駅
  { lat: 34.9858, lng: 135.7588 }, // 京都駅
  { lat: 34.7025, lng: 135.4959 }, // 大阪駅
  { lat: 43.0687, lng: 141.3508 }, // 札幌駅
]

const STEP_MS = 3000

const logEl = document.querySelector<HTMLDivElement>('#log')!
const mapEl = document.querySelector<HTMLDivElement>('#map')!
const panoEl = document.querySelector<HTMLDivElement>('#pano')!

function log(message: string): void {
  const time = new Date().toLocaleTimeString('ja-JP')
  logEl.textContent = `${time}  ${message}\n${logEl.textContent ?? ''}`
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

async function findPanoId(location: google.maps.LatLngLiteral): Promise<string> {
  const { streetView } = await loadMapsLibraries()
  const service = new streetView.StreetViewService()
  const { data } = await service.getPanorama({
    location,
    radius: 300,
    sources: [streetView.StreetViewSource.OUTDOOR],
  })
  const id = data.location?.pano
  if (!id) throw new Error(`パノラマが見つからない: ${location.lat}, ${location.lng}`)
  return id
}

// 出題時と同じ見せ方（住所・道路名を隠す）。ロゴと©表示は消さない。
const PANORAMA_OPTIONS: google.maps.StreetViewPanoramaOptions = {
  addressControl: false,
  showRoadLabels: false,
  fullscreenControl: false,
}

let created = 0

async function createPanorama(): Promise<void> {
  const { streetView } = await loadMapsLibraries()
  const pano = await findPanoId(SPOTS[created % SPOTS.length]!)
  // 前のパノラマを捨てて、新しい要素に新しいインスタンスを作る
  const host = document.createElement('div')
  host.style.height = '100%'
  panoEl.replaceChildren(host)
  const panorama = new streetView.StreetViewPanorama(host, { ...PANORAMA_OPTIONS, pano })
  created += 1
  const n = created
  log(`パノラマ #${n} を作成`)
  panorama.addListener('status_changed', () => log(`パノラマ #${n} の状態: ${panorama.getStatus()}`))
}

async function replayOneGame(): Promise<void> {
  const { maps, streetView } = await loadMapsLibraries()
  const map = new maps.Map(mapEl, { center: SPOTS[0], zoom: 14, gestureHandling: 'greedy' })
  const host = document.createElement('div')
  host.style.height = '100%'
  panoEl.replaceChildren(host)
  const panorama = new streetView.StreetViewPanorama(host, PANORAMA_OPTIONS)
  log('地図 1・パノラマ 1 を作成。以降はインスタンスを作り直さない')

  for (const [i, spot] of SPOTS.entries()) {
    panorama.setPano(await findPanoId(spot))
    map.setCenter(spot)
    log(`ラウンド ${i + 1}/${SPOTS.length}: setPano と setCenter`)
    await sleep(STEP_MS)
  }
  log('1ゲーム分の再現が終わった。数分後に Metrics を確認する')
}

function bind(selector: string, action: () => Promise<void>): void {
  const button = document.querySelector<HTMLButtonElement>(selector)!
  button.addEventListener('click', () => {
    button.disabled = true
    action()
      .catch((error: unknown) => log(`エラー: ${error instanceof Error ? error.message : String(error)}`))
      .finally(() => {
        button.disabled = false
      })
  })
}

bind('#new-panorama', createPanorama)
bind('#one-game', replayOneGame)
