import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { DemoMapProvider } from './demo/demoProvider'
import { DEMO_BOUNDS, DEMO_SPOTS } from './demo/demoSpots'
import { createPlayLimit, type PlayLimit } from './game/playLimit'
import { chooseProviderKind } from './game/providerChoice'
import type { MapProvider } from './game/provider'
import type { GameOptions } from './game/session'
import type { SpotSource } from './composables/useGame'

/**
 * 地図サービスの選び方は src/game/providerChoice.ts。
 * - キーなしでビルドするとデモ版（Google に通信しない）。
 * - 開発サーバーでは ?provider=google を付けたときだけ Google 版。
 * - 本番（GitHub Actions が Secrets のキーを入れてビルド）は Google 版。?provider=demo でデモ版。
 * 出題地点：Google 版は四日市市の中からランダム（src/regions/yokkaichi.ts）。デモ版は東京駅の周りのダミー地点のまま。
 */
/**
 * Google 版で、1つのブラウザが1日に遊べるゲーム数。
 * Google 側の日次の上限（150回＝75ゲーム）を1人で使い切らないための補助で、お金の守りの本体は Google 側の上限。
 */
const GOOGLE_DAILY_GAMES = 20

async function chooseProvider(): Promise<{
  createProvider: () => MapProvider
  spots: SpotSource
  options: GameOptions
  regionName: string
  /** 地図以外に使ったデータの出典（ホームに出す） */
  credits: string[]
  isDemo: boolean
  playLimit: PlayLimit | null
}> {
  const kind = chooseProviderKind({
    dev: import.meta.env.DEV,
    hasKey: Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY),
    search: window.location.search,
  })
  // キーの条件を if にも書くのは、キーなしのビルドで Google 版のコードを丸ごと落とすため
  if (import.meta.env.VITE_GOOGLE_MAPS_API_KEY && kind === 'google') {
    // Google 版のコードは、使うときだけ読み込む（本番の JS に含めない）
    const [{ GoogleMapProvider }, region, { YOKKAICHI_AREA, YOKKAICHI_AREA_CREDIT }] = await Promise.all([
      import('./maps/googleProvider'),
      import('./regions/yokkaichi'),
      import('./regions/yokkaichiArea'),
    ])
    return {
      createProvider: () =>
        new GoogleMapProvider({
          bounds: region.YOKKAICHI_BOUNDS,
          area: YOKKAICHI_AREA,
          searchRadiusMeters: region.YOKKAICHI_SEARCH_RADIUS_METERS,
        }),
      // ゲームのたびに、市の中からランダムに候補を作る
      spots: () => region.yokkaichiRandomSpots(),
      options: { scaleMeters: region.YOKKAICHI_SCALE_METERS },
      regionName: region.YOKKAICHI_NAME,
      credits: [YOKKAICHI_AREA_CREDIT],
      isDemo: false,
      playLimit: createPlayLimit({ limit: GOOGLE_DAILY_GAMES }),
    }
  }
  return {
    createProvider: () => new DemoMapProvider(DEMO_BOUNDS),
    spots: DEMO_SPOTS,
    options: {},
    regionName: 'デモ（東京駅の周り）',
    credits: [],
    isDemo: true,
    playLimit: null,
  }
}

/**
 * 最初の演出は、そのタブで初めて開いたときだけ出す。動きを減らす設定の人には出さない。
 * 記録は sessionStorage（タブを閉じると消える）。
 */
function shouldShowIntro(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    if (sessionStorage.getItem('terraclue:intro-seen')) return false
    sessionStorage.setItem('terraclue:intro-seen', '1')
  } catch {
    // 保存できなくても、演出は出してよい
  }
  return true
}

void chooseProvider().then((provider) => {
  // 各ラウンドの始めに「ROUND 2 / 5」を少し見せて、切り替わりの間をつくる
  createApp(App, { ...provider, showIntro: shouldShowIntro(), roundIntroMs: 900 }).mount('#app')
})
