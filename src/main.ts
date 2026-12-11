import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { DemoMapProvider } from './demo/demoProvider'
import { DEMO_BOUNDS, DEMO_SPOTS } from './demo/demoSpots'

// いまはデモ版だけ。Google 版の MapProvider と出題地点ができたら、ここで切り替える
createApp(App, {
  createProvider: () => new DemoMapProvider(DEMO_BOUNDS),
  spots: DEMO_SPOTS,
  regionName: 'デモ（東京駅の周り）',
  isDemo: true,
}).mount('#app')
