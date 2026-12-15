/**
 * リンクを共有したときのプレビュー画像（OGP、1200×630）を描く。開発用（ogp.html）。
 * 描いた PNG は public/ogp.png に置き、index.html の og:image から指す。
 *
 * 色は、ゲームを開いたときに選ばれている川越町の青（アイコンと同じ）。Google の地図・ストリートビューは入れない。
 */
import { drawBrandMark, mixColor } from '../game/resultCard'
import { DEFAULT_REGION_ID, findRegion } from '../regions/regions'

const WIDTH = 1200
const HEIGHT = 630
const SANS = "system-ui, 'Segoe UI', 'Hiragino Sans', 'Yu Gothic UI', Roboto, sans-serif"
const PAPER = '#f4f0e4'
const ACCENT = findRegion(DEFAULT_REGION_ID).theme.light
const TEXT_H = '#16221c'
const TEXT = '#4f564f'

/** 背景の等高線（TopoBackdrop.vue と同じ考え方の、ゆがんだ輪） */
function drawContours(ctx: CanvasRenderingContext2D) {
  const peaks = [
    { x: 140, y: 120, rings: 12, step: 30, seed: 0.3 },
    { x: 1080, y: 540, rings: 12, step: 34, seed: 1.7 },
  ]
  ctx.save()
  ctx.strokeStyle = mixColor(ACCENT, '#c9bd9a', 0.22)
  for (const peak of peaks) {
    for (let index = 0; index < peak.rings; index += 1) {
      const radius = peak.step * (index + 1)
      ctx.beginPath()
      for (let i = 0; i <= 96; i += 1) {
        const angle = (i / 96) * Math.PI * 2
        const wobble =
          1 +
          0.13 * Math.sin(3 * angle + peak.seed + index * 0.35) +
          0.07 * Math.sin(5 * angle - peak.seed * 2 + index * 0.2) +
          0.04 * Math.cos(2 * angle + index * 0.5)
        const x = peak.x + Math.cos(angle) * radius * wobble * 1.25
        const y = peak.y + Math.sin(angle) * radius * wobble
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.globalAlpha = index % 4 === 3 ? 0.9 : 0.55
      ctx.lineWidth = index % 4 === 3 ? 2 : 1.3
      ctx.stroke()
    }
  }
  ctx.restore()
}

export function drawOgp(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = mixColor(ACCENT, PAPER, 0.07)
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  drawContours(ctx)

  // 真ん中に、印と名前、「要はあのゲーム」、ひとこと
  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 128px ${SANS}`
  const name = 'TerraClue'
  const markSize = 100
  const gap = 28
  const nameWidth = ctx.measureText(name).width
  const left = (WIDTH - markSize - gap - nameWidth) / 2
  drawBrandMark(ctx, left, 120, markSize, ACCENT)
  ctx.fillStyle = TEXT_H
  ctx.textAlign = 'left'
  ctx.fillText(name, left + markSize + gap, 232)

  ctx.textAlign = 'center'
  ctx.fillStyle = ACCENT
  ctx.font = `800 64px ${SANS}`
  ctx.fillText('要はあのゲーム', WIDTH / 2, 356)

  ctx.fillStyle = TEXT_H
  ctx.font = `600 34px ${SANS}`
  ctx.fillText('風景を見て、その場所を地図で当てる。', WIDTH / 2, 438)
  ctx.fillStyle = TEXT
  ctx.font = `500 28px ${SANS}`
  ctx.fillText('地元の土地勘、ためしてみよう。', WIDTH / 2, 486)

  ctx.font = `500 22px ${SANS}`
  ctx.fillText('ta-tsu150.github.io/terraclue', WIDTH / 2, 586)
  ctx.textAlign = 'left'
}

const canvas = document.querySelector<HTMLCanvasElement>('#ogp')
const ctx = canvas?.getContext('2d')
if (ctx) {
  await document.fonts.ready
  drawOgp(ctx)
}
