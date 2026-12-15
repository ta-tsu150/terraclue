import type { Bounds, LatLng } from './geo'
import { formatDistance, formatScore } from './format'
import type { Rank } from './rank'
import { MAX_ROUND_SCORE } from './scoring'

/**
 * 結果カード（友達に送る画像）。Canvas に描いて PNG にする。
 *
 * Google の規約で、ストリートビューの画像や、地図の画像・データ（パノラマの位置を含む）はカードに入れられない。
 * なので、入れるのは自分で持っているものだけにする：地域名、テーマの色、市町の形（OpenStreetMap の境界）、
 * 称号、合計点、各ラウンドの距離と得点、日付、サイトのアドレス。
 * 正解の位置も入れない（まだ遊んでいない人への答えになるのも避ける）。
 */
export interface ResultCardData {
  /** 「三重県 川越町」 */
  regionLabel: string
  /** 地域のテーマの色（明るい画面の方） */
  color: string
  /**
   * 地域の形。bounds はカードに映す範囲（川越町は陸だけ）、credit は出典。
   * land を渡すと、境界のうち陸と重なるところだけを描く（境界が海の上を含む川越町のため）。
   */
  outline?: {
    area: readonly (readonly LatLng[])[]
    land?: readonly (readonly LatLng[])[]
    bounds: Bounds
    credit: string
  }
  rank: Rank
  totalScore: number
  maxScore: number
  rounds: readonly { distanceMeters: number; score: number }[]
  playedOn: Date
  /** 「ta-tsu150.github.io/terraclue」 */
  siteLabel: string
}

export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350

const SANS = "system-ui, 'Segoe UI', 'Hiragino Sans', 'Yu Gothic UI', Roboto, sans-serif"
const PAPER = '#f4f0e4'
const TEXT_H = '#16221c'
const TEXT = '#4f564f'
const TRACK = '#ece6d4'
const FOREST = '#1f6f5c'
const MARGIN = 72

/** 2つの色（#rrggbb）を混ぜる。ratio は a の割合 */
export function mixColor(a: string, b: string, ratio: number): string {
  const parse = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  const ca = parse(a)
  const cb = parse(b)
  const mixed = ca.map((value, i) => Math.round(value * ratio + cb[i]! * (1 - ratio)))
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/**
 * 地域の形を、箱の中に収まる座標（px）に直す。映す範囲（bounds）が、縦横の比を保って箱の真ん中に収まるようにする。
 * 経度は緯度に合わせて縮める（そのままだと東西に伸びて見える）。frame は映す範囲を直したもの。
 * 同じ bounds と box なら同じ直し方になるので、境界と陸を別々に直して重ねられる。
 */
export function fitOutline(
  area: readonly (readonly LatLng[])[],
  bounds: Bounds,
  box: Box,
): { rings: { x: number; y: number }[][]; frame: Box } {
  const lngScale = Math.cos((((bounds.north + bounds.south) / 2) * Math.PI) / 180)
  const spanX = (bounds.east - bounds.west) * lngScale
  const spanY = bounds.north - bounds.south
  const scale = Math.min(box.width / spanX, box.height / spanY)
  const width = spanX * scale
  const height = spanY * scale
  const left = box.x + (box.width - width) / 2
  const top = box.y + (box.height - height) / 2
  const project = (point: LatLng) => ({
    x: left + (point.lng - bounds.west) * lngScale * scale,
    y: top + (bounds.north - point.lat) * scale,
  })
  return { rings: area.map((ring) => ring.map(project)), frame: { x: left, y: top, width, height } }
}

function formatDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
}

/** カードのファイル名（terraclue-20261215.png） */
export function cardFileName(date: Date): string {
  return `terraclue-${formatDate(date).replaceAll('.', '')}.png`
}

function font(size: number, weight = 400): string {
  return `${weight} ${size}px ${SANS}`
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

/** TerraClue の印（BrandMark.vue と同じ形）。幅 48・高さ 60 の座標で描く */
export function drawBrandMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 48, size / 48)
  ctx.beginPath()
  ctx.moveTo(24, 58)
  ctx.bezierCurveTo(24, 58, 4, 36, 4, 22)
  ctx.arc(24, 22, 20, Math.PI, 0)
  ctx.bezierCurveTo(44, 36, 24, 58, 24, 58)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.globalAlpha = 0.85
  ctx.beginPath()
  ctx.moveTo(11, 24)
  ctx.bezierCurveTo(15, 18, 20, 16, 24, 18)
  ctx.bezierCurveTo(28, 20, 31, 19, 37, 15)
  ctx.moveTo(14, 31)
  ctx.bezierCurveTo(18, 27, 22, 26, 25, 28)
  ctx.bezierCurveTo(28, 30, 31, 29, 34, 26)
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.arc(24, 14, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = '#fff'
  ctx.fill()
  ctx.restore()
}

type Ring = { x: number; y: number }[]

function tracePath(ctx: CanvasRenderingContext2D, rings: readonly Ring[]) {
  ctx.beginPath()
  for (const ring of rings) {
    ring.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)))
    ctx.closePath()
  }
}

/**
 * 形（境界、陸を渡したときは境界と陸の重なり）の中だけに描けるようにする。
 * Canvas の clip は重ねるほど狭まる（重なりになる）ので、境界と陸で2回 clip する。
 */
function clipToShape(ctx: CanvasRenderingContext2D, area: Ring[], land: Ring[] | null) {
  tracePath(ctx, area)
  ctx.clip()
  if (land) {
    tracePath(ctx, land)
    ctx.clip()
  }
}

/**
 * 形の縁を描く。縁は「陸の中の境界」と「境界の中の海岸線」なので、両方の線を形の中だけに描く。
 * 線の半分は形の外で切れるので、太さは倍にする。
 */
function strokeShape(ctx: CanvasRenderingContext2D, area: Ring[], land: Ring[] | null, width: number) {
  ctx.lineWidth = width * 2
  ctx.lineJoin = 'round'
  tracePath(ctx, area)
  ctx.stroke()
  if (land) {
    tracePath(ctx, land)
    ctx.stroke()
  }
}

/**
 * 市町の形を箱の中に描く（地域の色で塗って縁取る）。陸を渡すと、境界と陸の重なりだけを描く。
 * contours を true にすると、まわりに形を広げた線を何本か引いて等高線に見立てる。
 * 結果カードと、リンクのプレビュー画像（src/dev/ogp.ts）で使う。
 */
export function drawRegionShape(
  ctx: CanvasRenderingContext2D,
  outline: { area: readonly (readonly LatLng[])[]; land?: readonly (readonly LatLng[])[]; bounds: Bounds },
  box: Box,
  color: string,
  options: { contours?: boolean; lineWidth?: number } = {},
): void {
  const { bounds } = outline
  const { rings: area, frame } = fitOutline(outline.area, bounds, box)
  const land = outline.land ? fitOutline(outline.land, bounds, box).rings : null
  const cx = frame.x + frame.width / 2
  const cy = frame.y + frame.height / 2
  const contour = mixColor(color, '#c9bd9a', 0.25)
  const scales = options.contours ? [1.14, 1.3, 1.48, 1.7] : []
  for (const [i, scale] of scales.entries()) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(scale, scale)
    ctx.translate(-cx, -cy)
    clipToShape(ctx, area, land)
    ctx.globalAlpha = 0.55 - i * 0.11
    ctx.strokeStyle = contour
    strokeShape(ctx, area, land, 2.5 / scale)
    ctx.restore()
  }
  ctx.save()
  clipToShape(ctx, area, land)
  ctx.fillStyle = mixColor(color, PAPER, 0.2)
  ctx.fillRect(box.x - box.width, box.y - box.height, box.width * 3, box.height * 3)
  ctx.strokeStyle = color
  strokeShape(ctx, area, land, options.lineWidth ?? 6)
  ctx.restore()
}

/** カードの市町の形。形がない地域（デモ版）では、代わりに TerraClue の印を大きく描く */
function drawOutline(ctx: CanvasRenderingContext2D, data: ResultCardData, box: Box) {
  if (!data.outline) {
    drawBrandMark(ctx, CARD_WIDTH / 2 - 110, box.y + (box.height - 275) / 2, 220, data.color)
    return
  }
  drawRegionShape(ctx, data.outline, box, data.color, { contours: true })
}

/** カードを描く。ctx は CARD_WIDTH × CARD_HEIGHT の Canvas のもの */
export function drawResultCard(ctx: CanvasRenderingContext2D, data: ResultCardData): void {
  const accent = data.color
  const right = CARD_WIDTH - MARGIN

  // 背景：紙の色にテーマの色を少し混ぜる（アプリの背景と同じ考え方）
  ctx.fillStyle = mixColor(accent, PAPER, 0.07)
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, CARD_WIDTH, 14)

  // 見出し：印と名前、日付
  drawBrandMark(ctx, MARGIN, 58, 42, accent)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = TEXT_H
  ctx.font = font(50, 800)
  ctx.textAlign = 'left'
  ctx.fillText('TerraClue', MARGIN + 60, 106)
  ctx.fillStyle = TEXT
  ctx.font = font(30, 500)
  ctx.textAlign = 'right'
  ctx.fillText(formatDate(data.playedOn), right, 104)

  ctx.textAlign = 'left'
  ctx.fillStyle = accent
  ctx.font = font(56, 800)
  ctx.fillText(data.regionLabel, MARGIN, 200)

  drawOutline(ctx, data, { x: MARGIN, y: 236, width: CARD_WIDTH - MARGIN * 2, height: 440 })

  // 称号
  ctx.font = font(40, 800)
  ctx.textAlign = 'center'
  const chipWidth = ctx.measureText(data.rank.title).width + 64
  ctx.fillStyle = mixColor(accent, PAPER, 0.15)
  roundedRect(ctx, (CARD_WIDTH - chipWidth) / 2, 712, chipWidth, 70, 35)
  ctx.fill()
  ctx.fillStyle = accent
  ctx.fillText(data.rank.title, CARD_WIDTH / 2, 762)

  // 合計点
  const total = formatScore(data.totalScore)
  const max = ` / ${formatScore(data.maxScore)}点`
  ctx.font = font(140, 800)
  const totalWidth = ctx.measureText(total).width
  ctx.font = font(40, 500)
  const maxWidth = ctx.measureText(max).width
  const start = (CARD_WIDTH - totalWidth - maxWidth) / 2
  ctx.textAlign = 'left'
  ctx.fillStyle = TEXT_H
  ctx.font = font(140, 800)
  ctx.fillText(total, start, 920)
  ctx.fillStyle = TEXT
  ctx.font = font(40, 500)
  ctx.fillText(max, start + totalWidth, 920)
  ctx.textAlign = 'center'
  ctx.font = font(32, 500)
  ctx.fillText(data.rank.comment, CARD_WIDTH / 2, 972)

  // ラウンドごとの距離と得点
  const barLeft = 420
  const barRight = 800
  data.rounds.forEach((round, i) => {
    const y = 1048 + i * 50
    ctx.textAlign = 'left'
    ctx.fillStyle = accent
    ctx.font = font(32, 800)
    ctx.fillText(`R${i + 1}`, MARGIN, y)
    ctx.textAlign = 'right'
    ctx.fillStyle = TEXT_H
    ctx.font = font(32, 500)
    ctx.fillText(formatDistance(round.distanceMeters), 370, y)
    ctx.fillStyle = TRACK
    roundedRect(ctx, barLeft, y - 20, barRight - barLeft, 14, 7)
    ctx.fill()
    const ratio = Math.max(0, Math.min(1, round.score / MAX_ROUND_SCORE))
    if (ratio > 0) {
      const gradient = ctx.createLinearGradient(barLeft, 0, barRight, 0)
      gradient.addColorStop(0, FOREST)
      gradient.addColorStop(1, accent)
      ctx.fillStyle = gradient
      roundedRect(ctx, barLeft, y - 20, Math.max(14, (barRight - barLeft) * ratio), 14, 7)
      ctx.fill()
    }
    ctx.fillStyle = TEXT_H
    ctx.font = font(34, 800)
    ctx.fillText(formatScore(round.score), right, y)
  })

  // 足もと：サイトのアドレスと、形のデータの出典
  ctx.fillStyle = TEXT
  ctx.textAlign = 'left'
  ctx.font = font(26, 500)
  ctx.fillText(data.siteLabel, MARGIN, CARD_HEIGHT - 44)
  if (data.outline) {
    ctx.textAlign = 'right'
    ctx.font = font(22, 400)
    ctx.fillText(data.outline.credit, right, CARD_HEIGHT - 46)
  }
}

/** カードを PNG にする。描けない端末（Canvas が使えない）では reject する */
export async function renderResultCard(data: ResultCardData, doc: Document = document): Promise<Blob> {
  const canvas = doc.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('この端末では画像を作れませんでした')
  // 文字の形が読み込まれる前に描くと、別の書体になることがある
  await doc.fonts?.ready
  drawResultCard(ctx, data)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('画像を作れませんでした'))), 'image/png')
  })
}
