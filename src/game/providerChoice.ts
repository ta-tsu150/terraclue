export type ProviderKind = 'google' | 'demo'

/**
 * Google 版とデモ版のどちらで動かすかを決める。
 * - キーなしでビルドしたら、必ずデモ版（Google に通信しない）。Secrets を入れ忘れても費用は出ない。
 * - 開発サーバーでは、URL に ?provider=google を付けたときだけ Google 版。開くだけで課金の数に入るので、明示したときに限る。
 * - 本番（キーありでビルド）は Google 版。?provider=demo を付けるとデモ版を見られる。
 */
export function chooseProviderKind({
  dev,
  hasKey,
  search,
}: {
  dev: boolean
  hasKey: boolean
  /** location.search（例：'?provider=google'） */
  search: string
}): ProviderKind {
  if (!hasKey) return 'demo'
  const wanted = new URLSearchParams(search).get('provider')
  if (dev) return wanted === 'google' ? 'google' : 'demo'
  return wanted === 'demo' ? 'demo' : 'google'
}
