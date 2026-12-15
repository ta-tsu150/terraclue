/**
 * 一時的な調査用：iPhone で最終結果の欄が途中までスクロールされた状態で出る原因を調べる。
 * URL に ?debug=scroll を付けたときだけ GameScreen から読み込まれる（ふだんは読み込まれない）。
 * 最終結果を出してから8秒の間、スクロールしうる要素の位置・触った操作・フォーカス・画面の大きさの変化を記録し、
 * 画面の左上に表示する（スクリーンショットを送ってもらう）。原因が分かったら、このファイルごと消す。
 */
const WATCH_MS = 8000

export function startScrollDebug(panel: HTMLElement): void {
  const started = performance.now()
  const lines: string[] = []
  const box = document.createElement('pre')
  box.setAttribute(
    'style',
    [
      'position:fixed',
      'top:0',
      'left:0',
      'right:0',
      'z-index:2147483647',
      'max-height:45vh',
      'margin:0',
      'padding:6px',
      'overflow:auto',
      'font:11px/1.35 ui-monospace,monospace',
      'white-space:pre-wrap',
      'color:#fff',
      'background:rgba(0,0,0,.85)',
    ].join(';'),
  )
  box.addEventListener('click', () => box.remove())
  document.body.append(box)

  const t = () => `${Math.round(performance.now() - started)}ms`.padStart(7)
  const name = (el: Element | null) => {
    if (!el) return 'null'
    const cls = typeof el.className === 'string' && el.className ? `.${el.className.split(' ').slice(0, 2).join('.')}` : ''
    const text = el instanceof HTMLElement ? el.innerText.trim().slice(0, 12).replace(/\s+/g, ' ') : ''
    return `${el.tagName.toLowerCase()}${cls}${text ? `「${text}」` : ''}`
  }
  const log = (line: string) => {
    lines.push(`${t()} ${line}`)
    box.textContent = `scroll debug（タップで閉じる）\n${lines.join('\n')}`
  }

  // スクロールしうる要素（結果の欄と、その外側すべて）
  const scrollers: [string, () => number][] = [['panel', () => panel.scrollTop]]
  for (let el = panel.parentElement; el; el = el.parentElement) {
    const target = el
    scrollers.push([name(target).slice(0, 18), () => target.scrollTop])
  }
  scrollers.push(['window', () => window.scrollY])
  const snapshot = () =>
    scrollers
      .map(([label, get]) => [label, get()] as const)
      .filter(([label, value]) => label === 'panel' || value !== 0)
      .map(([label, value]) => `${label}=${Math.round(value)}`)
      .join(' ')

  log(`start ${snapshot()} h=${panel.scrollHeight}/${panel.clientHeight} active=${name(document.activeElement)}`)
  log(`ua=${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 90)}`)

  let last = snapshot()
  const poll = window.setInterval(() => {
    const now = snapshot()
    if (now !== last) log(`poll ${now}`)
    last = now
  }, 50)

  const listeners: [EventTarget, string, EventListener][] = []
  const on = (target: EventTarget, type: string, fn: EventListener) => {
    target.addEventListener(type, fn, { capture: true, passive: true })
    listeners.push([target, type, fn])
  }
  on(panel, 'scroll', () => log(`scroll panel=${Math.round(panel.scrollTop)}`))
  for (const type of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'wheel', 'keydown']) {
    on(document, type, (event) => log(`${type} on ${name(event.target as Element)}`))
  }
  on(document, 'focusin', (event) => log(`focusin ${name(event.target as Element)}`))
  on(window, 'resize', () => log(`resize ${window.innerWidth}x${window.innerHeight}`))
  if (window.visualViewport) {
    const vv = window.visualViewport
    on(vv, 'resize', () => log(`vv-resize ${Math.round(vv.width)}x${Math.round(vv.height)} top=${Math.round(vv.offsetTop)}`))
    on(vv, 'scroll', () => log(`vv-scroll top=${Math.round(vv.offsetTop)}`))
  }

  window.setTimeout(() => {
    window.clearInterval(poll)
    for (const [target, type, fn] of listeners) target.removeEventListener(type, fn, { capture: true })
    log(`end ${snapshot()} active=${name(document.activeElement)}`)
  }, WATCH_MS)
}
