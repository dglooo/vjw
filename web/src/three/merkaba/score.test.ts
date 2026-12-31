import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { FACES, frame, WALLS } from './frame'
import { score } from './score'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }
function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frameAt = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: v.bass, energy: .7, silent: false, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const t = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1, orbit: 1 }, hand)
    owned = hand.active
    return { ...t, now, active: hand.active, rings: t.rings.map(r => ({ ...r })) }
  }
  /** Seconds of a plain beat: the kick on 1 and 3, the snare on 2 and 4. */
  const play = (seconds: number, more: Partial<typeof quiet> = {}) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frameAt({ kick: +(beat < .1), snare: +(beat >= 1 && beat < 1.1), ...more })
  })
  return { frame: frameAt, play }
}

test('the frame is closed, and the planes the rays use are its own strips', () => {
  const { position, index, normal, rim } = frame(3, 2), at = (i: number) => position.slice(3 * i, 3 * i + 3), key = (i: number) => at(i).map(x => (Math.round(x * 1e4) + 0).toString()).join()
  const sides = new Map<string, number>()
  for (let i = 0; i < index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const [p, q] = [key(index[i + a]), key(index[i + b])]
    sides.set(p < q ? p + q : q + p, (sides.get(p < q ? p + q : q + p) ?? 0) + (p < q ? 1 : -1))
  }
  expect([...sides.values()].filter(Boolean)).toEqual([]) // every side is walked once each way
  const off = (p: readonly number[], q: readonly number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2] - p[3]
  for (let i = 0; i < position.length / 3; i++) {
    const mine = rim[4 * i + 3] ? WALLS.slice(2 * rim[4 * i + 2], 2 * rim[4 * i + 2] + 2) : FACES, n = normal.slice(3 * i, 3 * i + 3)
    expect(mine.some(p => Math.abs(off(p, at(i))) < 1e-9 && p[0] * n[0] + p[1] * n[1] + p[2] * n[2] > .999)).toBe(true)
    for (const p of FACES) expect(off(p, at(i))).toBeLessThan(1e-9)
  }
})

test('a build presses the two together and sucks the splinters in; the drop tears it wide at once', () => {
  const f = film(), rest = f.play(6), build = f.play(6, { build: .8 }), last = build.at(-1)!
  expect(Math.max(...rest.map(t => t.tear))).toBeLessThan(.15)
  expect(last.press).toBeGreaterThan(.9)
  expect(last.gap).toBeLessThan(.02)
  expect(last.flow).toBeLessThan(build[60].flow)
  const drop = [f.frame({ kick: 1 }, 'start'), ...f.play(.3)]
  expect(drop.findIndex(t => t.setup === 'wide')).toBeLessThan(3)
  expect(Math.max(...drop.map(t => t.tear))).toBeGreaterThan(1.2)
  expect(drop.at(-1)!.storm).toBeGreaterThan(.5)
  expect(Math.max(...drop[3].rings.map(r => r.force))).toBeGreaterThan(2.5)
})

test('in the hold it locks and tears on every weight, through different shots; the second D brings it home', () => {
  const f = film()
  f.play(4)
  f.frame({ kick: 1 }, 'start')
  const hold = f.play(20), tears = hold.filter((t, i) => i > 0 && t.tear > .3 && hold[i - 1].tear <= .3).length
  expect(tears).toBeGreaterThan(14)
  expect(Math.min(...hold.slice(30).map(t => t.tear))).toBeLessThan(.08)
  expect(new Set(hold.map(t => t.setup)).size).toBeGreaterThanOrEqual(5)
  for (const t of hold) expect(t.view.eye[1]).toBeGreaterThan(-1.95) // over the water
  const home = [f.frame({}, 'release'), ...f.play(2)]
  expect(home.at(-1)!.active).toBe(false)
  expect(home.at(-1)!.setup).toBe('hero')
  expect(home.at(-1)!.tear).toBeLessThan(.15)
})
