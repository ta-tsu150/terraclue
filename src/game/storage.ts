/** localStorage のうち、このゲームが使う読み書きだけ */
export type SimpleStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * ブラウザの localStorage。使えない（プライベートモードなど）ときは、ページを開いている間だけ覚える入れ物を返す。
 */
export function browserStorage(): SimpleStorage {
  try {
    const storage = window.localStorage
    const probe = 'terraclue:probe'
    storage.setItem(probe, '1')
    storage.removeItem(probe)
    return storage
  } catch {
    const memory = new Map<string, string>()
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
    }
  }
}
