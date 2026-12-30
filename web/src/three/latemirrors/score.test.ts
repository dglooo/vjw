import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { score, SPAN, type Take } from './score'
import { area, shatter } from './shatter'

const BPM = 120, HZ = 60

function film(drums = true) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (build = 0, action?: ManualDrop['action']): Take => {
    const now = ++i / HZ, beat = now * BPM / 60, kick = +(drums && beat % 2 < .2), snare = +(drums && (beat + 1) % 2 < .2 && !build), hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / HZ, kick, bass: .7, energy: .7, silent: false, manualDrop: hand }, { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick, bass: .7, sub: .7, subBody: .7, hats: 0 })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { kick, snare, hats: +(beat % 1 > .5), bass: .7, build, pace: 1, force: 1 }, hand)
    owned = hand.active
    // The arrays are used again in the next frame.
    return { ...take, turn: take.turn.slice(), late: take.late.slice(), shown: take.shown.slice(), crack: take.crack.slice(), away: take.away.slice(), lit: take.lit.slice() }
  }
}
type Frame = ReturnType<typeof film>
const run = (frame: Frame, seconds: number, build = 0) => Array.from({ length: Math.round(seconds * HZ) }, () => frame(build))
const all = (t: Take, a: Float32Array) => t.place.mirrors.map((_, k) => a[k])
/** The mirrors that show him. */
const full = (t: Take) => t.place.mirrors.flatMap((m, k) => !m.empty && t.shown[k] > .99 ? [k] : [])
const red = (t: Take) => t.place.mirrors.findIndex(m => m.red)
/** In a build, up to the last still moment. */
function emptied(frame: Frame) {
  run(frame, 6)
  return run(frame, 9, .8).filter(t => t.tense)
}

test('at rest every mirror keeps its own delay. A snare holds one of them back, then he catches up in it', () => {
  const frame = film()
  run(frame, 6)
  const held = new Set<number>()
  let most = 0
  for (const t of run(frame, 12)) {
    const behind = t.place.mirrors.flatMap((m, k) => m.empty || t.late[k] < m.late + .02 ? [] : [k])
    expect(behind.length).toBeLessThan(3) // the last one still hurries after him when the next one stops
    behind.forEach(k => { held.add(k); most = Math.max(most, t.late[k] - t.place.mirrors[k].late) })
    expect(Math.max(...all(t, t.late))).toBeLessThanOrEqual(SPAN + 1e-6)
  }
  expect([held.size > 3, most > .3]).toEqual([true, true])
})

test('in a build he goes out of one mirror after the other, far ones first, and at the end only the red one has him', () => {
  const press = emptied(film()), gone = press.map(t => full(t).length), end = press[press.length - 1]
  gone.forEach((n, i) => i && expect(n).toBeLessThanOrEqual(gone[i - 1]))
  expect(new Set(gone).size).toBeGreaterThan(6) // not all at once
  expect([full(press[0]).length, full(end), end.hush]).toEqual([9, [red(end)], 1])
  expect(Math.max(...press.slice(-HZ).map(t => t.step))).toBe(0) // one still moment
})

test('a build that breaks off gives him back one by one, and goes on from there', () => {
  const frame = film()
  emptied(frame)
  const pause = run(frame, 11), counts = new Set(pause.map(t => full(t).length))
  expect(counts.size).toBeGreaterThan(4)
  const back = full(pause[pause.length - 1]).length, next = run(frame, 2.4, .8)
  expect(back).toBeGreaterThan(1)
  expect(full(next[next.length - 1]).length).toBeLessThan(back)
})

test('the drop: every mirror breaks at once and every splinter shows him now. All the rest of the hold something large moves with the weight', () => {
  const frame = film()
  emptied(frame)
  frame(.9, 'start')
  const hold = run(frame, 40), first = hold[0]
  expect([first.on, first.setup, first.storm, Math.min(...all(first, first.away)) > .1, Math.max(...all(first, first.late))]).toEqual([true, 'burst', 1, true, 0])
  expect(Math.min(...all(hold[12], hold[12].away))).toBeGreaterThan(.95)
  expect(new Set(hold.map(t => t.setup)).size).toBeGreaterThanOrEqual(5)
  expect(hold.every(t => t.on && t.beam >= 0 && Math.max(...all(t, t.late)) <= SPAN + 1e-6)).toBe(true)
  for (let i = 0; i + 2 * HZ < hold.length; i += 2 * HZ) expect(hold[i + 2 * HZ].struck).toBeGreaterThan(hold[i].struck)
})

test('no kick is heard: the weight of the bar still moves the mirrors', () => {
  const frame = film(false)
  run(frame, 6)
  frame(0, 'start')
  const hold = run(frame, 16)
  for (let i = 0; i + 2 * HZ < hold.length; i += 2 * HZ) expect(hold[i + 2 * HZ].struck).toBeGreaterThan(hold[i].struck)
})

test('the release: the splinters go back into one frame after the other, he drifts apart again, and a new build starts whole', () => {
  const frame = film()
  run(frame, 6)
  frame(0, 'start')
  run(frame, 7)
  frame(0, 'release')
  const back = run(frame, 5), whole = back.map(t => all(t, t.away).filter(x => x === 0).length)
  expect([back[HZ].setup, Math.min(...all(back[0], back[0].away)) > .9]).toEqual(['mend', true])
  whole.forEach((n, i) => i && expect(n).toBeGreaterThanOrEqual(whole[i - 1]))
  expect([new Set(whole).size > 6, whole[whole.length - 1]]).toEqual([true, 10])
  const later = run(frame, 5), t = later[later.length - 1]
  t.place.mirrors.forEach((m, k) => m.empty || expect(t.late[k]).toBeGreaterThanOrEqual(m.late - .01))

  // A build in the middle of the return waits until the glass is whole.
  const other = film()
  run(other, 6)
  other(0, 'start')
  run(other, 7)
  other(0, 'release')
  const press = run(other, 14, .8), from = press.findIndex(x => x.tense)
  expect(from).toBeGreaterThan(2 * HZ)
  expect([Math.max(...all(press[from], press[from].away)), full(press[press.length - 1])]).toEqual([0, [red(press[from])]])
})

test('the pieces of a broken mirror cover the sheet once', () => {
  for (const [rays, chords, tall] of [[13, 3, .9], [9, 2, 3], [5, 2, 3]]) {
    const pieces = shatter(5, [.4, .6], rays, chords, tall)
    expect(pieces.reduce((s, p) => s + area(p.ring), 0)).toBeCloseTo(1, 3)
    expect(pieces.every(p => area(p.ring) > 0 && p.ring.every(([x, y]) => x > -1e-6 && x < 1 + 1e-6 && y > -1e-6 && y < 1 + 1e-6))).toBe(true)
  }
})
