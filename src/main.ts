import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { DemoMapProvider } from './demo/demoProvider'
import { DEMO_BOUNDS, DEMO_SPOTS } from './demo/demoSpots'
import type { MapProvider } from './game/provider'

/**
 * 地図サービスの選び方。
 * - ふだんはデモ版（Google に通信しない）。本番（GitHub Pages）もいまはデモ版だけ。
 * - 開発サーバーで URL に ?provider=google を付けたときだけ Google 版にする。
 *   開くだけで課金の数に入るので、うっかり読み込まないよう明示したときに限る。
 * 出題地点は、本物の地点ができるまでデモ用の地点（東京駅の周り）を両方で使う。
 */
async function chooseProvider(): Promise<{ createProvider: () => MapProvider; regionName: string; isDemo: boolean }> {
  const wantsGoogle = new URLSearchParams(window.location.search).get('provider') === 'google'
  if (import.meta.env.DEV && wantsGoogle) {
    // Google 版のコードは、使うときだけ読み込む（本番の JS に含めない）
    const { GoogleMapProvider } = await import('./maps/googleProvider')
    return {
      // デモ用の地点は手で選んでいないので、広めに探す
      createProvider: () => new GoogleMapProvider({ bounds: DEMO_BOUNDS, searchRadiusMeters: 200 }),
      regionName: '東京駅の周り（Google 版の試験）',
      isDemo: false,
    }
  }
  return {
    createProvider: () => new DemoMapProvider(DEMO_BOUNDS),
    regionName: 'デモ（東京駅の周り）',
    isDemo: true,
  }
}

void chooseProvider().then((provider) => {
  createApp(App, { ...provider, spots: DEMO_SPOTS }).mount('#app')
})
