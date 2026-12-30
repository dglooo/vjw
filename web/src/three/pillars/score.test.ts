import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { LINE, N, off } from './field'
import steel from './steel.glsl?raw'
import { score } from './score'
import type { Setup } from './shots'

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
    const lit: [side: number, row: number][] = [], glow = new Float32Array(N) // the open gaps; the brightest one of every row
    for (let k = 0; k < N * N; k++) for (const side of [1, 2]) {
      const x = t.steel.data[4 * k + side], row = k / N | 0
      if (x > glow[row]) glow[row] = x
      if (x > .1 && lit.length <= N) lit.push([side, row])
    }
    return { ...t, now, active: hand.active, form: t.order.form, h: t.steel.h.slice(), lit, glow }
  }
  /** Seconds of a plain beat: the kick on 1 and 3, the snare on 2 and 4. */
  const play = (seconds: number, more: Partial<typeof quiet> = {}, back = 1) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frame({ kick: +(beat < .1), snare: +(beat >= back && beat < back + .1), ...more })
  })
  return { frame, play }
}
const spread = (h: Float32Array) => Math.max(...h) - Math.min(...h), moved = (a: Float32Array, b: Float32Array) => a.reduce((n, x, i) => n + +(Math.abs(x - b[i]) > .02), 0)

test('field.ts and steel.glsl move the rows by the same amount', () => {
  const [, k, m, q, w] = steel.match(/\(z&127\)\*(\d+)%(\d+)\)\/(\d+)\.-\.5\)\*(\.\d+)/)!.map(Number)
  for (const z of [-70, -1, 0, 5, 64, 127]) expect(off(z)).toBeCloseTo((((z & 127) * k % m) / q - .5) * w, 9)
})

test('the snare holds every pillar where it is while the lens flies on; then the steel makes up for the time', () => {
  const takes = film().play(3.9), from = takes.findIndex((t, i) => i > 60 && t.held), to = takes.findIndex((t, i) => i > from && !t.held)
  expect(to - from).toBeGreaterThan(15)
  for (const t of takes.slice(from, to)) expect(moved(t.h, takes[from].h)).toBe(0)
  expect(Math.abs(takes[to].orbit - takes[from].orbit)).toBeGreaterThan(.02)
  expect(moved(takes[to + 20].h, takes[to].h)).toBeGreaterThan(500)
  const blows = film().play(4, { kick: 0 }, 0) // a snare on a weight is a blow and stops nothing
  expect(blows.some(t => t.held)).toBe(false)
  expect(moved(blows.at(-1)!.h, blows.at(-9)!.h)).toBeGreaterThan(500)
})

test.each([{}, { kick: 0 }])('the front runs outwards from beats 1 and 3, also where no kick is detected, and what it throws falls back', drums => {
  const takes = film().play(6, drums), up = takes.slice(1).map((t, i) => t.h.reduce((n, x, k) => n + +(x - takes[i].h[k] > .04), 0))
  const starts = up.flatMap((n, i) => n > 300 && !(up[i - 1] > 300) && !takes[i + 1].cut ? [takes[i + 1].now] : [])
  expect(starts.length).toBeGreaterThan(3)
  for (const t of starts) expect(Math.min(t % 1, 1 - t % 1)).toBeLessThan(.45) // the front needs a moment; the held snare may send the rest later
  for (const t of takes) expect(Math.max(...t.h)).toBeLessThan(12)
})

test('a build presses the field flat and black but for one line, and D tears it open', () => {
  const { frame, play } = film()
  play(3)
  const last = play(7, { build: 1 }).at(-1)!
  expect(last.setup).toBe('last')
  expect(spread(last.h)).toBeLessThan(.04)
  expect(last.lit).toHaveLength(N) // one gap, from edge to edge
  for (const at of last.lit) expect(at).toEqual([2, LINE])
  frame({ build: 1 }, 'start')
  const [first, ...rest] = play(.6)
  expect(first).toMatchObject({ burst: true, setup: 'fall', cut: true, active: true, shut: 0, form: 'well' })
  expect(Math.min(...first.h)).toBeLessThan(-30) // the hole is there on the first frame
  expect(Math.max(...first.h)).toBeLessThan(1) // and the rest is still the closed floor
  expect(Math.max(...rest.at(-1)!.h)).toBeGreaterThan(12)
})

test('the hold shows a new form on every phrase; the release runs them down from the horizon, and the thing below comes back', () => {
  const { frame, play } = film()
  play(3)
  frame({}, 'start')
  const open = play(21), forms = open.filter(t => t.cut).map(t => t.form)
  expect(new Set(forms).size).toBeGreaterThanOrEqual(6)
  forms.slice(1).forEach((f, i) => expect(f).not.toBe(forms[i]))
  expect(open.at(-1)!.active).toBe(true)
  const tops = open.filter(t => t.setup === 'erupt').map(t => Math.max(...t.h)), peak = tops.indexOf(Math.max(...tops))
  expect(tops[peak]).toBeGreaterThan(12.5) // the weight has thrown the shell apart
  expect(Math.min(...tops.slice(peak))).toBeLessThan(11.6) // and it is whole again
  frame({}, 'release')
  const back = play(5)
  expect(back[0]).toMatchObject({ setup: 'home', active: false })
  const dark = [-20, -8, 4, 15].map(z => back.findIndex(t => t.glow[z & N - 1] < .1))
  expect(dark[0]).toBeGreaterThan(0)
  dark.slice(1).forEach((d, i) => expect(d).toBeGreaterThan(dark[i]))
  expect(back.some(t => [-20, -8, 4, 15].every(z => spread(t.h.slice((z & N - 1) * N, (z & N - 1) * N + N)) < .1))).toBe(true)
  expect(back.find(t => [-20, -8, 4, 15].every(z => t.glow[z & N - 1] < .1))!.glow[LINE]).toBeGreaterThan(1) // one line stays alive
  expect(back.at(-1)!.setup).not.toBe('home')
  expect(spread(back.at(-1)!.h)).toBeGreaterThan(3)
}, 20_000)

test.each([2.85, 3.2])('the lens falls until the cut, wherever the grid was: D after %s s', at => {
  const { frame, play } = film()
  play(at)
  const fall = [frame({}, 'start'), ...play(3)].filter(t => t.setup === 'fall').map(t => t.view.eye[1])
  fall.slice(1).forEach((y, i) => expect(y).toBeLessThan(fall[i]))
  expect(fall.at(-1)).toBeLessThan(-33)
})

test('a build right after a release still closes the floor, and a pillar never flies off', () => {
  const { frame, play } = film()
  play(3)
  frame({}, 'start')
  play(6)
  frame({}, 'release')
  const takes = [...play(3, { build: 1 }), ...play(6, { build: 1 })]
  for (const t of takes.slice(170)) expect(Math.max(...t.h)).toBeLessThan(13)
  expect(takes.at(-1)!.setup).toBe('last' satisfies Setup)
  expect(spread(takes.at(-1)!.h)).toBeLessThan(.04)
})

test('30 and 60 frames a second show the same steel', () => {
  const [a, b] = [30, 60].map(hz => film(hz).play(4).at(-1)!)
  const apart = a.h.map((x, i) => Math.abs(x - b.h[i])).sort()
  expect(apart[Math.floor(.95 * apart.length)]).toBeLessThan(.25)
})
