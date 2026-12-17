import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { DemoMapProvider } from './demo/demoProvider'
import { DEMO_BOUNDS, DEMO_SPOTS } from './demo/demoSpots'
import { createDisplaySettingsStore } from './game/displaySettings'
import { createPlayLimit, type PlayLimit } from './game/playLimit'
import { chooseProviderKind } from './game/providerChoice'
import type { RegionChoice } from './game/setup'
import { createTermsConsent, type TermsConsent } from './game/termsConsent'

/**
 * 地図サービスの選び方は src/game/providerChoice.ts。
 * - キーなしでビルドするとデモ版（Google に通信しない）。
 * - 開発サーバーでは ?provider=google を付けたときだけ Google 版。
 * - 本番（GitHub Actions が Secrets のキーを入れてビルド）は Google 版。?provider=demo でデモ版。
 * 出題地域：Google 版は三重県の4市町（src/regions/regions.ts）から選び、その中からランダムに出題する。
 * デモ版は東京駅の周りのダミー地点のまま。
 */
/**
 * Google 版で、1つのブラウザが1日に遊べるゲーム数（どの地域でも合わせて数える）。
 * Google 側の日次の上限（150回＝75ゲーム）を1人で使い切らないための補助で、お金の守りの本体は Google 側の上限。
 */
const GOOGLE_DAILY_GAMES = 20

async function chooseProvider(): Promise<{
  regions: RegionChoice[]
  initialRegionId?: string
  /** 地図以外に使ったデータの出典（ホームに出す） */
  credits: string[]
  isDemo: boolean
  playLimit: PlayLimit | null
  termsConsent: TermsConsent | null
}> {
  const kind = chooseProviderKind({
    dev: import.meta.env.DEV,
    hasKey: Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY),
    search: window.location.search,
  })
  // キーの条件を if にも書くのは、キーなしのビルドで Google 版のコードを丸ごと落とすため
  if (import.meta.env.VITE_GOOGLE_MAPS_API_KEY && kind === 'google') {
    // Google 版のコードと地域のデータは、使うときだけ読み込む（デモ版の JS に含めない）
    const [{ GoogleMapProvider, googleMapsPanoramaUrl }, { REGIONS, DEFAULT_REGION_ID, BOUNDARY_CREDIT, randomSpotsFor }] = await Promise.all([
      import('./maps/googleProvider'),
      import('./regions/regions'),
    ])
    return {
      regions: REGIONS.map((region) => ({
        id: region.id,
        prefecture: region.prefecture,
        name: region.name,
        theme: region.theme,
        outline: { area: region.area, land: region.land, bounds: region.mapBounds, credit: BOUNDARY_CREDIT },
        placeLink: googleMapsPanoramaUrl,
        createProvider: () =>
          new GoogleMapProvider({
            bounds: region.mapBounds,
            area: region.area,
            searchRadiusMeters: region.searchRadiusMeters,
            outlineColor: region.theme.light,
          }),
        // ゲームのたびに、地域の中からランダムに候補を作る
        spots: () => randomSpotsFor(region),
        options: { scaleMeters: region.scaleMeters },
      })),
      initialRegionId: DEFAULT_REGION_ID,
      credits: [BOUNDARY_CREDIT],
      isDemo: false,
      playLimit: createPlayLimit({ limit: GOOGLE_DAILY_GAMES }),
      termsConsent: createTermsConsent(),
    }
  }
  return {
    regions: [
      {
        id: 'demo',
        name: 'デモ（東京駅の周り）',
        createProvider: () => new DemoMapProvider(DEMO_BOUNDS),
        spots: DEMO_SPOTS,
      },
    ],
    credits: [],
    isDemo: true,
    playLimit: null,
    termsConsent: null,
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
  createApp(App, {
    ...provider,
    displaySettings: createDisplaySettingsStore(),
    showIntro: shouldShowIntro(),
    roundIntroMs: 900,
  }).mount('#app')
})
