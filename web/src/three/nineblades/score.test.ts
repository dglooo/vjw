import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { score } from './score'
import type { Setup } from './shots'
import { BINDU, CELLS, figure, PARTS, TOWER, WALL } from './yantra'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }
function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }, hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: v.bass, energy: .7, silent: false, manualDrop: hand }, { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const t = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1, orbit: 1 }, hand)
    owned = hand.active
    return { ...t, now, active: hand.active, high: Array.from({ length: PARTS }, (_, k) => t.pose[4 * k]), turn: Array.from({ length: PARTS }, (_, k) => t.pose[4 * k + 1]) }
  }
  const play = (seconds: number, more: Partial<typeof quiet> = {}) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frame({ kick: +(beat < .1), snare: +(beat >= 1 && beat < 1.1), ...more })
  })
  return { frame, play }
}
const blades = (h: number[]) => h.slice(0, CELLS.length), tower = (h: number[]) => h.slice(TOWER, WALL)

test('nine triangles make forty-three blades in five rings, and neighbours are never in one group', () => {
  expect([0, 1, 2, 3, 4].map(r => CELLS.filter(c => c.ring === r).length)).toEqual([14, 10, 10, 8, 1])
  expect(new Set(CELLS.map(c => c.group)).size).toBe(9)
  const m = figure()
  expect([...m.position, ...m.normal].every(Number.isFinite)).toBe(true)
  expect(Math.max(...m.data.filter((_, i) => i % 4 === 0))).toBe(BINDU)
})

test('at rest the tower stays under the ash, a kick stamps one group, the snare lays the figure level', () => {
  const takes = film().play(6).slice(60), spread = (h: number[]) => Math.max(...blades(h)) - Math.min(...blades(h))
  for (const t of takes) expect(Math.max(...tower(t.high))).toBeLessThan(-.5)
  for (const t of takes) expect(Math.min(...blades(t.high))).toBeGreaterThanOrEqual(.099)
  expect(Math.min(...takes.map(t => spread(t.high)))).toBeLessThan(.3)
  expect(Math.max(...takes.map(t => spread(t.high)))).toBeGreaterThan(.9)
})

test('a build takes every blade into the ash and leaves the point in the middle', () => {
  const { play } = film()
  play(3)
  const last = play(5, { build: 1 }).at(-1)!
  expect(last.setup).toBe('sink')
  expect(Math.max(...blades(last.high))).toBeLessThan(-.05)
  expect(last.high[BINDU]).toBeGreaterThan(.05)
})

test('D raises nine levels in 0.3 s, the hold goes on through different forms, a second D brings the relief back', () => {
  const { frame, play } = film()
  play(3)
  play(2, { build: 1 })
  frame({ build: 1 }, 'start')
  const up = play(.3).at(-1)!, levels = tower(up.high)
  expect(up.setup).toBe('burst')
  expect(up.open).toBe(1)
  for (let k = 1; k < levels.length; k++) expect(levels[k]).toBeGreaterThan(levels[k - 1])
  expect(levels[8] - levels[0]).toBeGreaterThan(4)
  const hold = play(24)
  expect(hold.every(t => t.active)).toBe(true)
  expect(new Set(hold.map(t => t.setup)).size).toBeGreaterThanOrEqual(5)
  for (const s of ['shaft', 'inside', 'wheel'] as Setup[]) { // the levels go on turning on the beat
    const shot = hold.filter(t => t.setup === s)
    expect(Math.abs(shot.at(-1)!.turn[TOWER] - shot[0].turn[TOWER])).toBeGreaterThan(.9)
  }
  frame({}, 'release')
  const rest = play(9)
  expect(rest[0].setup).toBe('home')
  expect(rest.find(t => t.setup !== 'home')!.setup).toBe('hero')
  expect(Math.max(...tower(rest.at(-1)!.high))).toBeLessThan(-.5)
  for (const a of rest.at(-1)!.turn) expect(Math.abs(a)).toBeLessThan(.01)
})
