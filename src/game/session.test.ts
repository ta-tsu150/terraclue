import { describe, expect, it } from 'vitest'
import { FakeMapProvider } from './fakeProvider'
import { GameSession } from './session'
import { shuffleEnabledSpots, type Spot } from './spots'

// テスト用の架空の地点。赤道上に経度 0.01 度（約1.1km）ずつ並べる。実在の出題地点ではない
const makeSpots = (count: number): Spot[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `test-${i}`,
    regionId: 'test',
    lat: 0,
    lng: i * 0.01,
    enabled: true,
  }))

// 毎回同じ値を返す乱数（並べ替えの結果を固定する）
const fixedRandom = () => 0

async function playRound(session: GameSession, provider: FakeMapProvider, missLng = 0) {
  await session.startRound()
  const shown = provider.shown.at(-1)!
  provider.placeGuess({ lat: shown.lat, lng: shown.lng + missLng })
  return session.confirmGuess()
}

describe('shuffleEnabledSpots', () => {
  it('無効な地点を除き、重複なく並べる', () => {
    const spots = makeSpots(6)
    spots[2]!.enabled = false
    const queue = shuffleEnabledSpots(spots)
    expect(queue).toHaveLength(5)
    expect(new Set(queue.map((spot) => spot.id)).size).toBe(5)
    expect(queue.some((spot) => spot.id === 'test-2')).toBe(false)
  })

  it('元の配列は変えない', () => {
    const spots = makeSpots(4)
    const before = spots.map((spot) => spot.id)
    shuffleEnabledSpots(spots)
    expect(spots.map((spot) => spot.id)).toEqual(before)
  })
})

describe('GameSession', () => {
  it('5ラウンドを最後まで遊べて、全問ぴったりなら 25,000 点', async () => {
    const provider = new FakeMapProvider()
    const session = new GameSession(provider, makeSpots(8), { random: fixedRandom })

    for (let round = 1; round <= 5; round += 1) {
      const result = await playRound(session, provider)
      expect(result.score).toBe(5_000)
      expect(session.results).toHaveLength(round)
    }
    expect(session.isFinished).toBe(true)
    expect(session.totalScore).toBe(25_000)
    expect(provider.results).toHaveLength(5)
  })

  it('同じゲームで同じ地点を2回出さない', async () => {
    const provider = new FakeMapProvider()
    const session = new GameSession(provider, makeSpots(5))
    for (let round = 0; round < 5; round += 1) await playRound(session, provider)
    expect(new Set(provider.shown.map((spot) => spot.id)).size).toBe(5)
  })

  it('外れた距離に応じて点が下がる', async () => {
    const provider = new FakeMapProvider()
    const session = new GameSession(provider, makeSpots(5), { random: fixedRandom })
    // 赤道上で経度 0.009 度 ≒ 1,001m
    const result = await playRound(session, provider, 0.009)
    expect(result.distanceMeters).toBeCloseTo(1_000.75, 0)
    expect(result.score).toBe(1_838)
  })

  it('採点には、指定座標ではなく実際に表示したパノラマの位置を使う', async () => {
    const provider = new FakeMapProvider({ offset: { lat: 0.001, lng: 0 } })
    const session = new GameSession(provider, makeSpots(5), { random: fixedRandom })
    await session.startRound()
    const spot = provider.shown.at(-1)!
    provider.placeGuess({ lat: spot.lat, lng: spot.lng })
    const result = session.confirmGuess()
    expect(result.answer).toEqual({ lat: spot.lat + 0.001, lng: spot.lng })
    expect(result.distanceMeters).toBeGreaterThan(100)
  })

  it('パノラマがない地点は飛ばして、次の地点を出す', async () => {
    const provider = new FakeMapProvider({ unavailableSpotIds: ['test-1', 'test-3'] })
    const session = new GameSession(provider, makeSpots(7), { random: fixedRandom })
    for (let round = 0; round < 5; round += 1) await playRound(session, provider)
    expect(session.isFinished).toBe(true)
    expect(provider.shown.map((spot) => spot.id)).not.toContain('test-1')
    expect(provider.shown.map((spot) => spot.id)).not.toContain('test-3')
  })

  it('表示できる地点が尽きたら、ラウンドを始められない', async () => {
    const provider = new FakeMapProvider({ unavailableSpotIds: ['test-0', 'test-1'] })
    const session = new GameSession(provider, makeSpots(5), { random: fixedRandom })
    for (let round = 0; round < 3; round += 1) await playRound(session, provider)
    await expect(session.startRound()).rejects.toThrow('表示できる地点が足りず')
  })

  it('地点がラウンド数より少なければ、最初から作れない', () => {
    expect(() => new GameSession(new FakeMapProvider(), makeSpots(4))).toThrow('足りません')
  })

  it('ピンを置く前には確定できない', async () => {
    const provider = new FakeMapProvider()
    const session = new GameSession(provider, makeSpots(5))
    await session.startRound()
    expect(() => session.confirmGuess()).toThrow('ピンが置かれていません')
  })

  it('ラウンドの外で置かれたピンは、次のラウンドの回答にならない', async () => {
    const provider = new FakeMapProvider()
    const session = new GameSession(provider, makeSpots(5))
    await playRound(session, provider)
    provider.placeGuess({ lat: 1, lng: 1 })
    await session.startRound()
    expect(session.currentGuess).toBeNull()
  })

  it('回答する前に次のラウンドへは進めない', async () => {
    const provider = new FakeMapProvider()
    const session = new GameSession(provider, makeSpots(5))
    await session.startRound()
    await expect(session.startRound()).rejects.toThrow('回答がまだです')
  })

  it('ふりかえりは、終わってから。ラウンドの番号を確かめて地図サービスに伝える', async () => {
    const provider = new FakeMapProvider()
    const session = new GameSession(provider, makeSpots(5), { random: fixedRandom })
    expect(() => session.startReview()).toThrow()
    for (let i = 0; i < 5; i += 1) await playRound(session, provider)
    session.startReview()
    session.focusReview(4)
    session.showReviewOverview()
    expect(() => session.focusReview(5)).toThrow()
    expect(() => session.focusReview(-1)).toThrow()
    expect(provider.reviewLog).toEqual(['start', 4, 'overview'])
  })

  it('終わったあとはラウンドを始められない', async () => {
    const provider = new FakeMapProvider()
    const session = new GameSession(provider, makeSpots(5))
    for (let round = 0; round < 5; round += 1) await playRound(session, provider)
    await expect(session.startRound()).rejects.toThrow('もう終わっています')
  })
})
