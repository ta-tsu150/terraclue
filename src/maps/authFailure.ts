declare global {
  interface Window {
    /** Maps JavaScript API が、キーの認証に失敗したときに呼ぶ関数（決まった名前のグローバル関数） */
    gm_authFailure?: () => void
  }
}

export interface AuthFailureHub {
  /** 認証の失敗を知らせてもらう。戻り値で登録を解除する */
  subscribe(listener: () => void): () => void
  /** 登録された全員に知らせる */
  notify(): void
}

export function createAuthFailureHub(): AuthFailureHub {
  const listeners = new Set<() => void>()
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    notify() {
      for (const listener of [...listeners]) listener()
    },
  }
}

let globalHub: AuthFailureHub | null = null

/**
 * window.gm_authFailure を通して、キーの認証の失敗を知らせてもらう。
 *
 * Maps JavaScript API は、キーが無効・リファラーが許可されていない・API が有効でないなどのときに
 * 地図を灰色にするだけで、エラーを投げない。そのままだと黙って遊べなくなるので、この関数で拾って画面に出す。
 * 日次の上限を超えたときに呼ばれるかは確かめていない（12/11 の試験では、上限を超えてもパノラマは表示された）。
 */
export function subscribeAuthFailure(listener: () => void): () => void {
  if (!globalHub) {
    const hub = createAuthFailureHub()
    window.gm_authFailure = () => hub.notify()
    globalHub = hub
  }
  return globalHub.subscribe(listener)
}
