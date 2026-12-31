import { expect, test } from 'vitest'
import type { Drive } from '../rustle/score'
import { arms } from './arms'
import { PAIRS, place, score, type Take } from './score'

const BPM = 174
/** The room at 60 frames a second: `open` from `drop` to `release`, a build before it. */
function play(seconds: number, drop = 99, release = 99) {
  const direct = score(), takes: Take[] = []
  for (let i = 0; i < seconds * 60; i++) {
    const t = i / 60, beat = t * BPM / 60, on = t >= drop && t < release, kick = Math.exp(-(beat % 2) * 60 / BPM * 9), build = on || t > release ? 0 : Math.max(0, Math.min(1, (t - drop + 3) / 3))
    const p = { uOpen: on ? 1 : 0, uPressure: .4, uFlutter: 0 } as unknown as Drive
    takes.push(direct(t, { bpm: BPM, beat, bar: beat / 4, confidence: 1 } as never, p, { kick, snare: Math.exp(-((beat + 1) % 2) * 3), hats: Math.exp(-(beat * 2 % 1) * 5), build, bass: on ? .75 : .4, pace: 1, force: 1 }))
  }
  return takes
}
const span = (t: Take) => t.first + (PAIRS - 1) * t.step
const at = (all: Take[], s: number) => all[Math.round(s * 60)]

test('the build folds the fan and brings the moon, the drop throws it round the whole circle within 0.3 s', () => {
  const all = play(9, 6)
  expect(span(at(all, 5.95))).toBeLessThan(.5 * span(at(all, 2)))
  expect(at(all, 5.95).sun[2]).toBeLessThan(.6)
  expect(at(all, 5.95).sun[3]).toBeGreaterThan(.6)
  expect(span(at(all, 6.3))).toBeGreaterThan(2.6)
  expect(at(all, 6.3).sun[2]).toBeGreaterThan(2 * at(all, 5.95).sun[2])
  expect(at(all, 6.3).sun[3]).toBeLessThan(.2)
})

test('the hold shows at least four different shots and one without him, the release brings him and the sun back', () => {
  const all = play(24, 2, 18), held = all.slice(2 * 60 + 5, 18 * 60)
  expect(new Set(held.map(t => t.setup)).size).toBeGreaterThanOrEqual(4)
  expect(Math.min(...held.map(t => t.man))).toBeLessThan(.02)
  const end = all.at(-1)!
  expect([end.on, end.man > .98, Math.abs(end.sun[2] - 1.02) < .2, end.sun[3] < .05]).toEqual([false, true, true, true])
})

test('the arms of the fan stand evenly, mirror each other, and never jump except on a cut', () => {
  const all = play(12, 5)
  for (const t of all) for (let r = 0; r < PAIRS; r++) {
    const a = place(t, r, -1), b = place(t, r, 1)
    if (!t.hub || !t.whirl) expect(a.hand[0]).toBeCloseTo(-b.hand[0], 6) // the wheel turns as a whole
    expect([...b.hand, ...b.elbow, ...b.shoulder, b.solid, b.dust].every(Number.isFinite)).toBe(true)
  }
  for (let i = 1; i < all.length; i++) if (!all[i].cut) {
    const a = place(all[i - 1], 4, 1).hand, b = place(all[i], 4, 1).hand
    // The drop breaks the fan open in a few frames: that is a fast flight, not a jump.
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(all[i].burst < .2 ? .4 : .3)
  }
})

test('the arm finder sees a raised hand, not the head, not an arm that hangs', () => {
  const w = 320, h = 180, data = new Uint8Array(w * h), find = arms()
  const bar = (x0: number, y0: number, x1: number, y1: number, r: number) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - x0 - t * dx, y - y0 - t * dy) < r) data[y * w + x] = 255 } }
  bar(160, 42, 160, 58, 18)
  bar(160, 60, 160, 90, 12)
  bar(125, 100, 195, 100, 16)
  bar(160, 110, 160, 180, 42)
  bar(205, 105, 250, 125, 9)
  bar(250, 125, 262, 45, 8) // his arm on the right of the picture goes up
  let out: ReturnType<typeof find> = null
  for (let i = 0; i < 12; i++) out = find({ w, h, data }, 16 / 9, .5, .65, i === 0)
  const [left, right] = out!.sides
  expect(right!.good).toBeGreaterThan(.33)
  expect(Math.hypot(right!.hand[0] * h - 262, right!.hand[1] * h - 38)).toBeLessThan(9)
  expect(left?.good ?? 0).toBeLessThan(.1)
})
