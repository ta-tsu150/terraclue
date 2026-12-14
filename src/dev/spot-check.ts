// spot-check.html 用。ランダム出題で、候補の近くにパノラマが見つかる割合を調べる。
// vite build の入力は index.html だけなので、このページは本番に含まれない。
import { haversineDistanceMeters, isInsideArea } from '../game/geo'
import { loadMapsLibraries } from '../maps/loader'
import { yokkaichiRandomSpots } from '../regions/yokkaichi'
import { YOKKAICHI_AREA } from '../regions/yokkaichiArea'

const resultEl = document.querySelector<HTMLDivElement>('#result')!
const radiusEl = document.querySelector<HTMLInputElement>('#radius')!
const runEl = document.querySelector<HTMLButtonElement>('#run')!

runEl.addEventListener('click', async () => {
  runEl.disabled = true
  resultEl.textContent = '調べています…'
  const radius = Number(radiusEl.value) || 400
  const { streetView } = await loadMapsLibraries()
  const service = new streetView.StreetViewService()
  const spots = yokkaichiRandomSpots()
  const distances: number[] = []
  let outside = 0
  let missing = 0
  const startedAt = performance.now()
  for (const spot of spots) {
    try {
      const { data } = await service.getPanorama({
        location: { lat: spot.lat, lng: spot.lng },
        radius,
        sources: [streetView.StreetViewSource.GOOGLE, streetView.StreetViewSource.OUTDOOR],
        preference: streetView.StreetViewPreference.NEAREST,
      })
      const found = data.location?.latLng
      if (!found) throw new Error('位置なし')
      const position = { lat: found.lat(), lng: found.lng() }
      if (!isInsideArea(position, YOKKAICHI_AREA)) {
        outside += 1
        continue
      }
      distances.push(haversineDistanceMeters(spot, position))
    } catch {
      missing += 1
    }
  }
  const msPerSearch = (performance.now() - startedAt) / spots.length
  const sorted = [...distances].sort((a, b) => a - b)
  const median = sorted.length > 0 ? Math.round(sorted[Math.floor(sorted.length / 2)]!) : 0
  // 座標は出さない（どこが出たかは、ここでは見なくてよい）
  resultEl.textContent = [
    `候補 ${spots.length} か所（半径 ${radius} m）`,
    `使える：${distances.length}（${Math.round((distances.length / spots.length) * 100)}%）`,
    `見つからない：${missing}`,
    `見つかったが市の外：${outside}`,
    `候補から見つかったパノラマまでの距離（中央値）：${median} m`,
    `1回の検索：平均 ${Math.round(msPerSearch)} ms`,
  ].join('\n')
  document.body.dataset.done = 'true'
  runEl.disabled = false
})
