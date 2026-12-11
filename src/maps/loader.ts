import { importLibrary, setOptions } from '@googlemaps/js-api-loader'

let configured = false

/**
 * Maps JavaScript API の設定を一度だけ行う。importLibrary より先に呼ぶ必要がある。
 *
 * authReferrerPolicy: 'origin' は、キーのリファラー制限をドメイン単位
 * （https://ta-tsu150.github.io/*）にしたまま読み込めるようにするための指定。
 * 経緯は Docs/reports の Phase 0 調査レポートを参照。
 */
function configure(): void {
  if (configured) return
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  if (!key) {
    throw new Error('VITE_GOOGLE_MAPS_API_KEY が未設定です。.env.example を .env.local にコピーして値を入れてください。')
  }
  setOptions({ key, v: 'weekly', language: 'ja', region: 'JP', authReferrerPolicy: 'origin' })
  configured = true
}

export async function loadMapsLibraries() {
  configure()
  const [maps, streetView] = await Promise.all([importLibrary('maps'), importLibrary('streetView')])
  return { maps, streetView }
}
