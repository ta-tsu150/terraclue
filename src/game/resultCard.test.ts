import { describe, expect, it } from 'vitest'
import { cardFileName, drawResultCard, fitOutline, mixColor, type ResultCardData } from './resultCard'

/** Canvas の 2D コンテキストのフェイク。描いた文字を記録する（形は描かない） */
function recordingContext() {
  const texts: string[] = []
  const target: Record<string, unknown> = {
    fillText: (text: string) => texts.push(text),
    measureText: (text: string) => ({ width: text.length * 20 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
  }
  const ctx = new Proxy(target, {
    get: (object, key: string) => (key in object ? object[key] : () => {}),
    set: (object, key: string, value) => {
      object[key] = value
      return true
    },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts }
}

const area = [
  [
    { lat: 35.0, lng: 136.6 },
    { lat: 35.04, lng: 136.6 },
    { lat: 35.04, lng: 136.7 },
    { lat: 35.0, lng: 136.7 },
  ],
]

const data: ResultCardData = {
  regionLabel: '三重県 川越町',
  color: '#1f74b0',
  outline: { area, bounds: { south: 35.0, north: 35.04, west: 136.6, east: 136.7 }, credit: '市町の境界：© OpenStreetMap contributors' },
  rank: { title: '迷子の旅人', comment: '見覚えはある……気がする。' },
  totalScore: 8_123,
  maxScore: 25_000,
  rounds: [
    { distanceMeters: 2_100, score: 148 },
    { distanceMeters: 567, score: 1_944 },
  ],
  playedOn: new Date(2026, 11, 15, 12, 0),
  siteLabel: 'ta-tsu150.github.io/terraclue',
}

describe('結果カード', () => {
  it('地域名・称号・合計点・ラウンドごとの距離と得点・日付・アドレス・出典を描く', () => {
    const { ctx, texts } = recordingContext()
    drawResultCard(ctx, data)
    for (const text of ['TerraClue', '三重県 川越町', '迷子の旅人', '8,123', ' / 25,000点', 'R1', '2.1 km', '148', 'R2', '567 m', '1,944', '2026.12.15', 'ta-tsu150.github.io/terraclue', '市町の境界：© OpenStreetMap contributors']) {
      expect(texts).toContain(text)
    }
  })

  it('正解の位置（座標）は描かない', () => {
    const { ctx, texts } = recordingContext()
    drawResultCard(ctx, data)
    expect(texts.join(' ')).not.toMatch(/35\.\d|136\.\d/)
  })

  it('形がない地域（デモ版）では、出典を描かない', () => {
    const { ctx, texts } = recordingContext()
    drawResultCard(ctx, { ...data, outline: undefined, regionLabel: 'デモ（東京駅の周り）' })
    expect(texts).toContain('デモ（東京駅の周り）')
    expect(texts.some((text) => text.includes('OpenStreetMap'))).toBe(false)
  })

  it('形は、縦横の比を保って箱の真ん中に収める（経度は緯度に合わせて縮める）', () => {
    const box = { x: 0, y: 0, width: 1000, height: 400 }
    const { rings, frame: clip } = fitOutline(area, data.outline!.bounds, box)
    // 35度では経度 0.1度 ≒ 緯度 0.082度。横 0.082 : 縦 0.04 なので、高さいっぱい（400px）で幅は約 819px
    expect(clip.height).toBeCloseTo(400)
    expect(clip.width).toBeCloseTo(819, 0)
    expect(clip.x).toBeCloseTo((1000 - clip.width) / 2)
    expect(rings[0]![0]).toEqual({ x: clip.x, y: 400 })
    expect(rings[0]![2]!.x).toBeCloseTo(clip.x + clip.width)
    expect(rings[0]![2]!.y).toBeCloseTo(0)
  })

  it('色を混ぜる', () => {
    expect(mixColor('#ffffff', '#000000', 0.5)).toBe('#808080')
    expect(mixColor('#1f74b0', '#f4f0e4', 1)).toBe('#1f74b0')
    expect(mixColor('#1f74b0', '#f4f0e4', 0)).toBe('#f4f0e4')
  })

  it('ファイル名に日付を入れる', () => {
    expect(cardFileName(new Date(2026, 0, 5))).toBe('terraclue-20260105.png')
  })
})
