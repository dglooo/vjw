import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { loop, LOOP } from './loop'
import { score } from './score'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }

function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: v.bass, energy: .7, silent: false, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const t = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1, orbit: 1 }, hand)
    owned = hand.active
    return { ...t, now, active: hand.active }
  }
  /** Seconds of a plain beat: the kick on 1 and 3, the snare on 2 and 4. */
  const play = (seconds: number, more: Partial<typeof quiet> = {}) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frame({ kick: +(beat < .1), snare: +(beat >= 1 && beat < 1.1), ...more })
  })
  return { frame, play }
}

test('the meridian is one even line: every bead is as far from the next as any other', () => {
  for (const shut of [0, 1]) {
    const q = new Float32Array(2 * LOOP), rim = loop(q, shut, 0)
    const gaps = Array.from({ length: LOOP }, (_, i) => Math.hypot(q[2 * ((i + 1) % LOOP)] - q[2 * i], q[2 * ((i + 1) % LOOP) + 1] - q[2 * i + 1]))
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(1.1)
    expect(rim).toBeGreaterThan(.2)
    expect(rim).toBeLessThan(.45)
  }
})

test('a build shuts the throat; D turns the field inside out far past the frame within 0.3 s; the release brings it home', () => {
  const { frame, play } = film()
  play(3)
  const last = play(6, { build: 1 }).at(-1)!
  expect(last).toMatchObject({ setup: 'last', throat: 0 })
  expect(last.shut).toBeGreaterThan(.9)
  frame({ build: 1 }, 'start') // the shared motion admits it on the next frame
  const open = play(20), first = open[0], soon = open[17].shells
  expect(first).toMatchObject({ burst: true, setup: 'fall', active: true })
  expect(open[17].shut).toBeLessThan(.02)
  expect(first.shells).toHaveLength(2)
  expect(soon[0][0]).toBeGreaterThan(.9) // the new field is there
  expect(soon[1][0]).toBeGreaterThan(1.4) // and the old one on its way past the lens
  expect(new Set(open.filter(t => t.cut).map(t => t.setup)).size).toBeGreaterThanOrEqual(5)
  expect(open.filter((t, i) => t.shells.length === 2 && open[i - 1]?.shells.length === 1).length).toBeGreaterThan(6) // again and again
  expect(open.at(-1)!.active).toBe(true)
  frame({}, 'release')
  const back = play(6)
  expect(back[0]).toMatchObject({ setup: 'home', active: false })
  expect(back.at(-1)!.shells).toEqual([[1, 1]])
  expect(back.at(-1)!.view.size).toBe(1)
})

test('kick, snare and hats each do their own job at rest', () => {
  const { play } = film(), takes = play(4, { hats: 0 })
  expect(takes.some(t => t.rings.some(r => r[1] > .8))).toBe(true)
  expect(Math.max(...takes.map(t => Math.abs(t.twist)))).toBeGreaterThan(.12)
  const still = film().play(4, { snare: 0 })
  expect(Math.max(...still.map(t => Math.abs(t.twist)))).toBeLessThan(.01)
  takes.slice(1).forEach((t, i) => expect(t.flow).toBeGreaterThan(takes[i].flow))
})
