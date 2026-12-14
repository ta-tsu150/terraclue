// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { subscribeAuthFailure } from './authFailure'

describe('subscribeAuthFailure', () => {
  it('Maps JavaScript API が gm_authFailure を呼ぶと、登録した全員に知らせる', () => {
    let first = 0
    let second = 0
    const stopFirst = subscribeAuthFailure(() => (first += 1))
    const stopSecond = subscribeAuthFailure(() => (second += 1))

    window.gm_authFailure?.()
    expect([first, second]).toEqual([1, 1])

    stopFirst()
    window.gm_authFailure?.()
    expect([first, second]).toEqual([1, 2])
    stopSecond()
  })
})
