import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { pieces, STRIDE } from './pieces'
import { hoist, score } from './score'
import { casters, fall, hang, ray, shoot, WALL, type Setup } from './shots'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }

function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: v.bass, energy: .7, silent: false, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const t = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1 }, hand)
    owned = hand.active
    return { ...t, now, active: hand.active, up: [...t.up], drop: [...t.drop], hits: t.hits.map(h => h && { ...h }), shades: t.shades.map(s => ({ ...s })), blows: t.blows.map(b => ({ ...b })) }
  }
  /** Seconds of a plain beat: the kick on 1 and 3, the snare on 2 and 4. */
  const play = (seconds: number, more: Partial<typeof quiet> = {}) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frame({ kick: +(beat < .1), snare: +(beat >= 1 && beat < 1.1), ...more })
  })
  return { frame, play }
}

test('a stone hangs, comes down like tons and is on the floor on the beat; it never bounces', () => {
  expect(hoist(0)).toBe(0)
  expect(hoist(.7)).toBe(1)
  expect(hoist(1)).toBeCloseTo(0)
  const way = Array.from({ length: 18 }, (_, i) => hoist(.83 + i / 100)), speed = way.slice(1).map((h, i) => way[i] - h)
  speed.slice(1).forEach((s, i) => expect(s).toBeGreaterThan(speed[i])) // it only ever gets faster
})

test('the snare stops the shadow; the stone and the lens go on, and then the shadow is with them again', () => {
  const takes = film().play(3.9), from = takes.findIndex((t, i) => i > 60 && t.held), to = takes.findIndex((t, i) => i > from && !t.held)
  expect(to - from).toBeGreaterThan(15)
  const cast = takes.slice(from, to), who = takes[from].who
  for (const t of cast) expect(t.shades).toEqual(cast[0].shades)
  expect(Math.max(...cast.map(t => t.drop[who])) - Math.min(...cast.map(t => t.drop[who]))).toBeGreaterThan(.15)
  expect(Math.abs(takes[to].orbit - takes[from].orbit)).toBeGreaterThan(.02)
  const own = casters(takes[to].setup, false, 0).findIndex(p => p.own === who), heft = shoot(takes[to].setup).bodies[who].fall ?? 1
  expect(Math.abs(takes[to + 12].shades[own].lift - takes[to + 12].drop[who] * heft)).toBeLessThan(.08)
})

test('a shadow leaps on beats 1 and 3 only', () => {
  const takes = film().play(12), goal = takes.slice(1).filter((t, i) => !t.cut && t.shades.some((s, j) => Math.abs(s.turn - takes[i].shades[j].turn) > .12))
  expect(goal.length).toBeGreaterThan(4)
  for (const t of goal) expect(t.now % 1).toBeLessThan(.2)
  // Whatever comes down, the shadow that goes is its own.
  const landed = takes.flatMap((t, i) => i > 9 && t.blows[0]?.since < .02 && takes[i + 9] && !takes.slice(i - 1, i + 10).some(x => x.cut) ? [i] : [])
  expect(new Set(landed.map(i => takes[i].setup)).size).toBeGreaterThan(1)
  for (const i of landed) {
    const j = casters(takes[i].setup, false, 0).findIndex(p => p.own === takes[i].who), [a, b] = [takes[i - 1].shades[j], takes[i + 9].shades[j]]
    expect(Math.abs(b.turn - a.turn) + Math.abs(b.step - a.step) + Math.abs(b.size - a.size) + +(b.to !== a.to)).toBeGreaterThan(.1)
  }
})

test('D: the shadows stand up one after another, light and dark trade places, the second press lays them down and the plaster is whole again', () => {
  const { frame, play } = film()
  play(4)
  frame({}, 'start') // it opens on the next frame
  const takes = play(24)
  expect(takes[0]).toMatchObject({ burst: true, setup: 'burst', cut: true, swap: 0, active: true, shut: 0 })
  expect(takes[0].up[0]).toBeGreaterThan(.3) // the first frame already shows it
  const stands = [0, 1, 2].map(i => takes.find(t => t.up[i] >= 1)!.now - takes[0].now)
  expect(stands[0]).toBeLessThan(.2)
  expect(stands[1] - stands[0]).toBeCloseTo(1, 1)
  expect(stands[2] - stands[1]).toBeCloseTo(1, 1)
  const crushed = [0, 1, 2].map(i => takes.find(t => t.hits[i]!.since >= 0)!)
  crushed.forEach((t, i) => expect(t.up[i]).toBeGreaterThanOrEqual(.4)) // nothing breaks before it is hit
  const shots = takes.filter(t => t.cut)
  expect(new Set(shots.map(t => t.setup)).size).toBeGreaterThanOrEqual(5)
  shots.forEach((t, i) => expect(t.swap).toBe(i % 2))
  frame({}, 'release')
  const back = play(5), empty = back.findIndex(t => !t.stands)
  expect(back[2]).toMatchObject({ back: true, stands: true, setup: takes[takes.length - 1].setup })
  expect(back[empty]).toMatchObject({ setup: 'hero', swap: 0 })
  expect(Math.max(...back[empty - 1].up)).toBe(0) // they lie before the cut
  // Each of them sinks into the floor, and only then its shadow is there.
  for (const t of back.slice(empty)) if (t.soak) t.soak.forEach((_, i) => expect(t.shades[i].on).toBe(+(t.up[i] <= 0)))
  const end = back[back.length - 1]
  expect(end.back).toBe(false)
  expect(end.hits.every(h => !h)).toBe(true)
})

test('a build closes the hall until a line of light is left, the drop opens it; a build right after a release waits for the plaster', () => {
  const { frame, play } = film()
  play(4)
  const last = play(6, { build: .8, kick: 0, snare: 0 }).at(-1)!
  expect(last).toMatchObject({ setup: 'last', tense: true })
  expect(last.shut).toBeGreaterThan(.9)
  expect(last.thin).toBeLessThan(.12)
  const long = play(10, { build: .8, kick: 0, snare: 0 }).map(t => +(t.shut > .72)) // nobody sits in the dark for longer than eight beats
  expect(Math.max(...long.join('').split('0').map(x => x.length))).toBeLessThan(4.1 * 60)
  frame({}, 'start')
  expect(play(1)[0]).toMatchObject({ burst: true, shut: 0, thin: 1 })
  frame({}, 'release')
  const back = play(6, { build: .8 })
  expect(back.filter(t => t.back).some(t => t.tense)).toBe(false)
  expect(back.at(-1)).toMatchObject({ tense: true, setup: 'last' })
})

test('thirty and sixty frames a second tell the same story', () => {
  const [slow, fast] = [30, 60].map(hz => {
    const { frame, play } = film(hz), falls = play(8).filter(t => t.blows[0]?.since < 1.5 / hz)
    expect(falls.length).toBeGreaterThan(4)
    for (const t of falls) expect(t.blows[0].force).toBeGreaterThan(.6) // every landing counts, whatever the frame rate
    frame({}, 'start')
    return play(8).filter((_, i) => i % (hz / 30) === hz / 30 - 1)
  })
  slow.forEach((t, i) => {
    expect(t.setup).toBe(fast[i].setup)
    t.up.forEach((x, k) => expect(Math.abs(x - fast[i].up[k])).toBeLessThan(.35))
    expect(Math.abs(t.orbit - fast[i].orbit)).toBeLessThan(.03)
  })
})

test('a hidden plate throws its shadow where the shot wants it, on the floor and on the wall', () => {
  for (const setup of ['hero', 'stairs', 'above', 'giant', 'hall'] as Setup[]) {
    const sun = ray(...shoot(setup).sun)
    for (const p of [...casters(setup, false, 0), ...casters(setup, true, 1)]) {
      const { m, t } = fall(hang(p, sun), sun), high = p.on === 'wall' ? p.at[1] : 0, z = p.on === 'wall' ? -WALL : p.at[1]
      const q = [p.at[0] - sun[0] * high / sun[1], z - sun[2] * high / sun[1]]
      expect(m[0] * q[0] + m[1] * q[1] + t[0]).toBeCloseTo(0, 5)
      expect(m[2] * q[0] + m[3] * q[1] + t[1]).toBeCloseTo(0, 5)
    }
  }
})

test('the pieces of a body start where the body was, land once and lie still, and come home', () => {
  const heap = pieces(), at = [1, 5, 2] as const, turn = [0, 0, 0, 1] as const, hit = (since: number, home = 0) => ({ since, home, push: [0, 1, .5] as const })
  const heights = (since: number, home = 0) => { const n = heap.lay(0, 0, at, turn, 2, hit(since, home)); return Array.from({ length: n }, (_, i) => heap.data[i * STRIDE + 1]) }
  expect(heap.lay(0, 0, at, turn, 2)).toBe(1)
  expect(heap.lay(0, 0, at, turn, 2, hit(3, 1))).toBe(1)
  expect(heights(0).length).toBeGreaterThan(8)
  const lying = heights(4)
  lying.forEach(y => { expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(2) })
  heights(9).forEach((y, i) => expect(y).toBeCloseTo(lying[i], 3))
})
