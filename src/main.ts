import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { DemoMapProvider } from './demo/demoProvider'
import { DEMO_BOUNDS, DEMO_SPOTS } from './demo/demoSpots'
import { createPlayLimit, type PlayLimit } from './game/playLimit'
import type { MapProvider } from './game/provider'

/**
 * 地図サービスの選び方。
 * - ふだんはデモ版（Google に通信しない）。本番（GitHub Pages）もいまはデモ版だけ。
 * - 開発サーバーで URL に ?provider=google を付けたときだけ Google 版にする。
 *   開くだけで課金の数に入るので、うっかり読み込まないよう明示したときに限る。
 * 出題地点は、本物の地点ができるまでデモ用の地点（東京駅の周り）を両方で使う。
 */
/**
 * Google 版で、1つのブラウザが1日に遊べるゲーム数。
 * Google 側の日次の上限（150回＝75ゲーム）を1人で使い切らないための補助で、お金の守りの本体は Google 側の上限。
 */
const GOOGLE_DAILY_GAMES = 20

async function chooseProvider(): Promise<{
  createProvider: () => MapProvider
  regionName: string
  isDemo: boolean
  playLimit: PlayLimit | null
}> {
  const wantsGoogle = new URLSearchParams(window.location.search).get('provider') === 'google'
  if (import.meta.env.DEV && wantsGoogle) {
    // Google 版のコードは、使うときだけ読み込む（本番の JS に含めない）
    const { GoogleMapProvider } = await import('./maps/googleProvider')
    return {
      // デモ用の地点は手で選んでいないので、広めに探す
      createProvider: () => new GoogleMapProvider({ bounds: DEMO_BOUNDS, searchRadiusMeters: 200 }),
      regionName: '東京駅の周り（Google 版の試験）',
      isDemo: false,
      playLimit: createPlayLimit({ limit: GOOGLE_DAILY_GAMES }),
    }
  }
  return {
    createProvider: () => new DemoMapProvider(DEMO_BOUNDS),
    regionName: 'デモ（東京駅の周り）',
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
  createApp(App, { ...provider, spots: DEMO_SPOTS, showIntro: shouldShowIntro(), roundIntroMs: 900 }).mount('#app')
})
