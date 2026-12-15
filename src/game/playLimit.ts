import { browserStorage, type SimpleStorage } from './storage'

/**
 * 1つのブラウザで1日に遊べるゲーム数の上限。
 *
 * お金の守りの本体は Google 側の日次クォータ（150回＝75ゲーム）で、こちらはその手前の補助。
 * 1人が続けて遊んでも、ほかの人の分まで使い切らないようにする。
 * 記録はブラウザの localStorage にあるだけなので、消せば回避できる（親しい友人向けなのでそれでよい）。
 */
export interface PlayLimit {
  /** 1日に遊べるゲーム数 */
  readonly limit: number
  /** 今日あと何ゲーム遊べるか */
  remaining(): number
  /** 1ゲーム分を使う。残りがなければ使わずに false を返す */
  consume(): boolean
  /** 次に回数が戻る（Google のクォータの日付が変わる）時刻 */
  resetsAt(): Date
}

type PlayStorage = SimpleStorage

export interface PlayLimitOptions {
  limit: number
  /** 既定は localStorage。使えない（プライベートモードなど）ときは、ページを開いている間だけ数える */
  storage?: PlayStorage
  now?: () => Date
  key?: string
}

/**
 * Google のクォータの「1日」。太平洋時間の0時で切り替わる（日本時間の17:00、夏時間の間は16:00）。
 * 上限の数え方を Google とそろえて、「今日はもう遊べない」の区切りを分かりやすくする。
 */
export function quotaDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

const HOUR_MS = 60 * 60 * 1000

/**
 * 次に quotaDay が変わる時刻（太平洋時間の0時）。
 * 太平洋時間は UTC から1時間単位でずれるので、UTC の毎正時を順に見れば見つかる（1日は最長25時間）。
 */
export function nextQuotaReset(now: Date): Date {
  const today = quotaDay(now)
  const time = new Date(Math.floor(now.getTime() / HOUR_MS) * HOUR_MS)
  for (let hours = 0; hours < 26; hours += 1) {
    time.setTime(time.getTime() + HOUR_MS)
    if (quotaDay(time) !== today) return time
  }
  return time
}

/** 「今日の 17:00」「明日の 17:00」のように、遊ぶ人の時計で回数が戻る時刻を言う */
export function formatResetTime(reset: Date, now: Date): string {
  const day = (date: Date) => new Intl.DateTimeFormat('ja-JP', { dateStyle: 'short' }).format(date)
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const when = day(reset) === day(now) ? '今日' : day(reset) === day(tomorrow) ? '明日' : day(reset)
  const time = new Intl.DateTimeFormat('ja-JP', { hour: '2-digit', minute: '2-digit' }).format(reset)
  return `${when}の ${time}`
}

export function createPlayLimit(options: PlayLimitOptions): PlayLimit {
  const { limit } = options
  const storage = options.storage ?? browserStorage()
  const now = options.now ?? (() => new Date())
  const key = options.key ?? 'terraclue:plays'

  function playedToday(): number {
    const today = quotaDay(now())
    try {
      const saved = JSON.parse(storage.getItem(key) ?? 'null') as { day?: unknown; count?: unknown } | null
      if (saved?.day !== today) return 0
      const count = saved.count
      return typeof count === 'number' && Number.isInteger(count) && count >= 0 ? count : 0
    } catch {
      return 0
    }
  }

  return {
    limit,
    remaining: () => Math.max(0, limit - playedToday()),
    consume() {
      const played = playedToday()
      if (played >= limit) return false
      try {
        storage.setItem(key, JSON.stringify({ day: quotaDay(now()), count: played + 1 }))
      } catch {
        // 保存できなくても遊べるようにする（Google 側の上限が本当の守り）
      }
      return true
    },
    resetsAt: () => nextQuotaReset(now()),
  }
}
