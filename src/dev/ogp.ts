/**
 * リンクを共有したときのプレビュー画像（OGP、1200×630）を描く。開発用（ogp.html）。
 * 描いた PNG は public/ogp.png に置き、index.html の og:image から指す。
 *
 * Google の地図・ストリートビューは入れない。市町の形は OpenStreetMap の境界なので、出典を画像に書く。
 */
import { drawBrandMark, drawRegionShape, mixColor } from '../game/resultCard'
import { BOUNDARY_CREDIT, REGIONS } from '../regions/regions'

const WIDTH = 1200
const HEIGHT = 630
const SANS = "system-ui, 'Segoe UI', 'Hiragino Sans', 'Yu Gothic UI', Roboto, sans-serif"
const PAPER = '#f4f0e4'
const ACCENT = '#e0562a'
const TEXT_H = '#16221c'
const TEXT = '#4f564f'

/** 背景の等高線（TopoBackdrop.vue と同じ考え方の、ゆがんだ輪） */
function drawContours(ctx: CanvasRenderingContext2D) {
  const peaks = [
    { x: 250, y: 150, rings: 12, step: 30, seed: 0.3 },
    { x: 980, y: 560, rings: 12, step: 34, seed: 1.7 },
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

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

export function drawOgp(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = mixColor(ACCENT, PAPER, 0.07)
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  drawContours(ctx)

  // 左：名前とひとこと
  drawBrandMark(ctx, 84, 150, 84, ACCENT)
  ctx.fillStyle = TEXT_H
  ctx.font = `800 104px ${SANS}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('TerraClue', 188, 246)
  ctx.font = `700 42px ${SANS}`
  ctx.fillText('風景を見て、', 88, 320)
  ctx.fillText('その場所を地図で当てる。', 88, 376)
  ctx.fillStyle = TEXT
  ctx.font = `500 30px ${SANS}`
  ctx.fillText('地元の土地勘、ためしてみよう。', 88, 430)

  ctx.font = `700 26px ${SANS}`
  const chip = '三重県の4市町から出題'
  const chipWidth = ctx.measureText(chip).width + 48
  ctx.fillStyle = mixColor(ACCENT, PAPER, 0.14)
  roundedRect(ctx, 88, 466, chipWidth, 54, 27)
  ctx.fill()
  ctx.fillStyle = ACCENT
  ctx.fillText(chip, 112, 503)

  // 右：4市町の形を、それぞれのテーマの色で（北から順に、左上・右上・左下・右下）
  ctx.fillStyle = 'rgba(255, 253, 246, 0.88)'
  roundedRect(ctx, 676, 56, 468, 500, 28)
  ctx.fill()
  const cell = { width: 204, height: 186 }
  REGIONS.forEach((region, i) => {
    const x = 700 + (i % 2) * 220
    const y = 76 + Math.floor(i / 2) * 238
    drawRegionShape(ctx, { area: region.area, land: region.land, bounds: region.mapBounds }, { x, y, ...cell }, region.theme.light, {
      lineWidth: 2.5,
    })
    ctx.fillStyle = region.theme.light
    ctx.font = `800 26px ${SANS}`
    ctx.textAlign = 'center'
    ctx.fillText(region.name, x + cell.width / 2, y + cell.height + 34)
    ctx.textAlign = 'left'
  })

  ctx.fillStyle = TEXT
  ctx.font = `400 16px ${SANS}`
  ctx.textAlign = 'right'
  ctx.fillText(BOUNDARY_CREDIT, 1144, 594)
  ctx.textAlign = 'left'
  ctx.font = `500 22px ${SANS}`
  ctx.fillText('ta-tsu150.github.io/terraclue', 88, 594)
}

const canvas = document.querySelector<HTMLCanvasElement>('#ogp')
const ctx = canvas?.getContext('2d')
if (ctx) {
  await document.fonts.ready
  drawOgp(ctx)
}
