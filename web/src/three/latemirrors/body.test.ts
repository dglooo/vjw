import { describe, expect, it } from 'vitest'
import { measure } from './body'

/** Somebody in 36 rows: head .2 m wide and .22 high, neck .11, shoulders .46, crown 0.1 m under the edge. `near`: how many times closer the lens is. */
const rows = (near: number, hands = false) => {
  const out = new Float32Array(72)
  for (let i = 0; i < 36; i++) {
    const y = (i + .5) / 36 * 1.1 / near - .1, w = y < 0 ? 0 : y < .22 ? hands ? .5 : .2 : y < .3 ? .11 : .46
    if (w) out.set([.5 - w * near / 4, .5 + w * near / 4], 2 * i)
  }
  return out
}

describe('how large he is and where the lens cuts him off', () => {
  it('leaves the usual picture alone and makes a close one smaller, by his head', () => {
    const far = measure(rows(1), 2, 1.1)!, close = measure(rows(2), 2, 1.1)!
    expect(far.size).toBeCloseTo(1.05, 5)
    expect(far.half).toBeCloseTo(.23, 2)
    expect(close.size! * .4).toBeCloseTo(.22, 2)
    expect(close.mid).toBeCloseTo(.5, 5)
  })
  it('says nothing about his size with the hands at the head, and nothing at all when nobody is there', () => {
    expect(measure(rows(1, true), 2, 1.1)!.size).toBeNull()
    expect(measure(new Float32Array(72), 2, 1.1)).toBeNull()
  })
})
