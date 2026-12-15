import { browserStorage, type SimpleStorage } from './storage'

/**
 * 利用規約（はじめる前に出す説明）への同意。
 *
 * Google マップを使うアプリは、利用者に「Google マップの機能とコンテンツを使っていること」と
 * 「Google マップ/Google Earth 追加利用規約と Google プライバシーポリシーが適用されること」を伝える決まりがある
 * （Google Maps Platform 利用規約 3.2.2(a)）。それを、最初にホームを開いたときに見せて同意してもらう。
 *
 * 同意したことは、このブラウザの localStorage に版番号で覚える。内容を変えたら TERMS_VERSION を上げると、
 * 次に開いたときにもう一度同意を求める。
 */
export const TERMS_VERSION = 1

export interface TermsConsent {
  /** 今の版に同意済みか */
  accepted(): boolean
  /** 同意したことを覚える */
  accept(): void
}

export interface TermsConsentOptions {
  /** 既定は localStorage。使えないときは、ページを開いている間だけ覚える */
  storage?: SimpleStorage
  key?: string
  version?: number
}

export function createTermsConsent(options: TermsConsentOptions = {}): TermsConsent {
  const storage = options.storage ?? browserStorage()
  const key = options.key ?? 'terraclue:terms-accepted'
  const version = String(options.version ?? TERMS_VERSION)
  // 保存に失敗しても、開いている間は同意済みとして扱う（毎回のラウンドで聞き直さない）
  let acceptedNow = false
  return {
    accepted() {
      if (acceptedNow) return true
      try {
        return storage.getItem(key) === version
      } catch {
        return false
      }
    },
    accept() {
      acceptedNow = true
      try {
        storage.setItem(key, version)
      } catch {
        // 保存できなくても遊べるようにする
      }
    },
  }
}
