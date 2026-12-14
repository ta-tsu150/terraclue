/**
 * 最終結果の称号。満点に対する割合で決める（ラウンド数が変わっても使えるように）。
 */
export interface Rank {
  title: string
  comment: string
}

const RANKS: readonly (Rank & { min: number })[] = [
  { min: 0.92, title: '歩く地図', comment: 'もはや地図そのもの。' },
  { min: 0.72, title: '地元の達人', comment: 'この街のことなら任せて。' },
  { min: 0.48, title: 'なかなかの土地勘', comment: 'だいたい分かる。あと一歩。' },
  { min: 0.24, title: '迷子の旅人', comment: '見覚えはある……気がする。' },
  { min: 0, title: 'はじめての街', comment: 'ここから覚えていこう。' },
]

export function rankFor(totalScore: number, maxScore: number): Rank {
  const ratio = maxScore > 0 ? totalScore / maxScore : 0
  const { title, comment } = RANKS.find((rank) => ratio >= rank.min) ?? RANKS.at(-1)!
  return { title, comment }
}
