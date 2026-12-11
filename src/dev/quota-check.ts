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

// Maps JavaScript API はクォータ超過などのエラーをコンソールに出す。見落とさないようページのログにも写す。
for (const level of ['error', 'warn'] as const) {
  const original = console[level].bind(console)
  console[level] = (...args: unknown[]) => {
    original(...args)
    const text = args.map(String).join(' ')
    if (/google|maps/i.test(text)) log(`コンソール（${level}）: ${text.slice(0, 300)}`)
  }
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

// 新しいパノラマを作り、状態が決まる（OK か失敗）まで待つ。待ちきれなければ打ち切る。
async function createPanorama(): Promise<void> {
  const { streetView } = await loadMapsLibraries()
  const pano = await findPanoId(SPOTS[created % SPOTS.length]!)
  // 前のパノラマを捨てて、新しい要素に新しいインスタンスを作る
  const host = document.createElement('div')
  host.style.height = '100%'
  panoEl.replaceChildren(host)
  created += 1
  const n = created
  const panorama = new streetView.StreetViewPanorama(host, { ...PANORAMA_OPTIONS, pano })
  log(`パノラマ #${n} を作成`)
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      log(`パノラマ #${n}: ${STATUS_TIMEOUT_MS / 1000}秒待っても状態が決まらない`)
      resolve()
    }, STATUS_TIMEOUT_MS)
    panorama.addListener('status_changed', () => {
      log(`パノラマ #${n} の状態: ${panorama.getStatus()}`)
      clearTimeout(timer)
      resolve()
    })
  })
}

const STATUS_TIMEOUT_MS = 5000

/**
 * 新しいパノラマを count 回、2秒ごとに作る。1回ごとに状態が決まるまで待つ。
 * - 21回：「1分あたり1人20回」の上限を超える回数
 * - 151回：日次上限（Map loads per day = 150）を超える回数。無料トライアル中は日次上限を 3 に下げられないため
 *
 * 2秒ごとだと1分に約28回になり、「1分あたり1人20回」の上限で一部が拒否される（拒否された分は使用量に数えられない）。
 * 日次上限だけを見るときは、指定した回数を4秒ごと（1分に15回）に作る。
 */
async function burstPanoramas(count: number, intervalMs = 2000): Promise<void> {
  log(`${count}回のパノラマ作成を始める（${intervalMs / 1000}秒ごと）`)
  const startedAt = performance.now()
  for (let i = 0; i < count; i += 1) {
    const stepStartedAt = performance.now()
    await createPanorama()
    const rest = intervalMs - (performance.now() - stepStartedAt)
    if (rest > 0) await sleep(rest)
  }
  const seconds = ((performance.now() - startedAt) / 1000).toFixed(1)
  log(`${count}回の作成が終わった（${seconds}秒）。数分後に、割り当ての使用量と指標のエラー（4xx）を確認する`)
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
bind('#burst', () => burstPanoramas(21))
bind('#burst-daily', () => burstPanoramas(151))
bind('#burst-slow', () => {
  const count = Number(document.querySelector<HTMLInputElement>('#slow-count')!.value)
  if (!Number.isInteger(count) || count < 1) return Promise.reject(new Error('回数は1以上の整数で入れる'))
  return burstPanoramas(count, 4000)
})
bind('#one-game', replayOneGame)
