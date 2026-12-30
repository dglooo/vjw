import { expect, test } from 'vitest'
import { burning, LEADER, purse, strike } from './strike'

const film = (seed: number, force = 1) => { const s = strike(seed, force, 1); return Array.from({ length: 120 }, (_, i) => burning({ ...s, age: i / 120 })) }

test('a strike: a dim leader, a blinding stroke, a few more at uneven times, and out within half a second', () => {
  for (let seed = 1; seed < 60; seed++) {
    const { strokes } = strike(seed, 1, 1), gaps = strokes.slice(1).map((t, i) => t - strokes[i]), all = film(seed), hit = all.findIndex(b => !b.stroke)
    expect(strokes[0]).toBe(LEADER)
    expect(gaps.length).toBeGreaterThan(0)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(.04)
    expect(Math.max(...gaps)).toBeLessThan(.12)
    expect(all[0].front).toBeLessThan(.4)
    expect(all[hit].channel).toBeGreaterThan(4 * all[hit - 1].channel)
    expect(all[hit].channel).toBe(Math.max(...all.map(b => b.channel)))
    expect(all.slice(72).every(b => b.channel * (1 - b.torn) < .01 && b.branches < .01)).toBe(true) // .6 s
  }
  expect(new Set(Array.from({ length: 20 }, (_, i) => strike(i + 1, 1, 1).strokes.join())).size).toBe(20)
})

test('the room sees one rise of light, however often the channel flickers', () => {
  for (let seed = 1; seed < 60; seed++) {
    const lamp = film(seed).map(b => b.lamp), up = lamp.flatMap((x, i) => i && x > lamp[i - 1] ? [i] : []), channel = film(seed).map(b => b.channel)
    expect(up).toHaveLength(1)
    expect(channel.filter((x, i) => i && x > 1.15 * channel[i - 1]).length).toBeGreaterThan(1)
  }
})

test('the light: the drop has paid, and then never more than two in any second of the budget', () => {
  const lit = purse(), given = [0], refused = purse()
  expect(lit({ time: 0, admit: () => false }, true)).toBe(true)
  for (let i = 1; i < 300; i++) if (lit({ time: i / 60, admit: () => true })) given.push(i / 60)
  expect(given.length).toBeGreaterThan(8)
  given.forEach((t, i) => { if (i > 1) expect(t - given[i - 2]).toBeGreaterThan(1) })
  expect([refused({ time: 1, admit: () => false }), refused(undefined)]).toEqual([false, false])
})
