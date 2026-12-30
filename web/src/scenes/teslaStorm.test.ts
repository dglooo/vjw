import { describe, expect, test } from 'vitest'
import { SLOTS, STRIDE, STRIKES } from '../three/volt/tree'
import { djType } from './atletikaMotion'
import { body, contour, face, LAMPS, sheet, teslaStorm, type Beat, type Poster } from './teslaStorm'

const DT = 1 / 60, quiet: Beat = { dt: DT, pace: 1, bpm: 174, kick: 0, snare: 0, hats: 0, bass: 0, build: 0, drop: 0, reveal: 0 }
// A person 1.1 wide at the shoulders and .3 at the head, in the middle of the stage.
const person = Array.from({ length: 64 }, (_, i) => { const y = 1 - i / 32, half = y > .45 ? .15 : .55; return y > .95 ? null : [y, -half, half] as const })
const poster = (reveal: number, who: Poster['person'] = person): Poster => ({ aspect: 16 / 9, ...djType(reveal, 0, 0), person: who })
/** The scene as the app drives it: `at` changes the drums by frame, D goes down in frame `from` and up in frame `to`. */
function play(frames: number, at: (n: number) => Partial<Beat>, { from = Infinity, to = Infinity, admit = (): boolean => true, who = person as Poster['person'] } = {}) {
  const storm = teslaStorm()
  let reveal = 0
  return Array.from({ length: frames }, (_, n) => {
    reveal = Math.min(1, Math.max(0, reveal + (n > from && n <= to ? DT / .25 : -DT / .9)))
    const s = storm({ ...quiet, drop: +(n >= from && n < from + 6), reveal, ...at(n) }, poster(reveal, who), { time: n * DT, admit })
    const bolts = Array.from({ length: STRIKES }, (_, i) => s.arc[4 * i] * (1 - s.run[4 * i + 2])), small = Array.from({ length: SLOTS - STRIKES }, (_, i) => s.arc[4 * (STRIKES + i)]).filter(x => x > 0).length
    return { bolts, small, drop: s.drop, light: s.light, wrote: s.wrote.length, touch: [...s.touch], lamps: s.lamps.slice(), pull: s.pull.slice(), sum: n === frames - 1 ? s.data.reduce((a, x) => a + x, 0) : 0, charge: s.charge }
  })
}
type Frame = ReturnType<typeof play>[0]
const dark = (f: Frame) => f.bolts.every(x => x < .02), alive = (f: Frame) => f.bolts.filter(x => x > .3).length
/** Frames in which another strike lands. */
const hits = (all: Frame[]) => all.flatMap((f, n) => n ? f.bolts.flatMap((x, i) => x > .5 && all[n - 1].bolts[i] < .25 && !all.slice(Math.max(0, n - 7), n).some(q => q.bolts[i] > .3) ? [n] : []) : [])
const kicks = (every: number, first = 0) => (n: number) => ({ kick: +(n >= first && (n - first) % every < 3) })

describe('the current of DJ Тесла 2', () => {
  test('keeps no clock of its own: without drums nothing burns, and at rest a drum has small arcs on the metal, no strike', () => {
    expect(play(240, () => ({})).every(f => f.small === 0 && f.wrote === 0 && dark(f))).toBe(true)
    expect(play(240, () => ({ bass: .5 })).filter(f => f.small).length).toBeGreaterThan(100) // a loud bass keeps the edges alive
    for (const drum of ['kick', 'snare', 'hats'] as const) {
      const all = play(90, n => ({ [drum]: +(n === 20) }))
      expect(all.slice(0, 20).every(f => !f.small)).toBe(true)
      expect(all[22].small).toBeGreaterThan(0)
      expect(all[89].small).toBe(0) // and it is over
      expect(all.every(dark)).toBe(true) // the strikes wait for the drop
      expect(all.slice(21, 30).some(f => f.wrote > 0 && f.small > 0)).toBe(true) // an arc does not stand: it jumps again in the same place
    }
  })

  test('at rest the small arcs on the front of the letters keep off his face', () => {
    // As large as in the camera: the chin is lower than the tops of the letters.
    const p = poster(0, person.map(r => r && (r[0] > .3 ? [r[0], -.22, .22] : r))), on = face(p), top = sheet(p, 0, 224)[1], storm = teslaStorm(), at: [number, number, number][] = []
    expect([[0, .7, 0], [0, .3, 0], [.25, .7, 0], [0, .97, 0]].map(q => on(q as [number, number, number]))).toEqual([true, false, false, false])
    for (let n = 0; n < 1200; n++) {
      const s = storm({ ...quiet, bass: .5, kick: +(n % 21 < 3), snare: +(n % 34 < 3), hats: +(n % 9 < 3) }, p, undefined)
      for (const [start, count] of s.wrote) for (let i = start; i < start + count; i++) at.push([...s.data.subarray(i * STRIDE, i * STRIDE + 3)] as [number, number, number])
    }
    const front = at.filter(q => q[1] < top)
    expect(front.length).toBeGreaterThan(2000)
    expect(front.filter(on).length / front.length).toBeLessThan(.002)
  })

  test('the drop is a storm: a dozen strikes in half a second, into him from both sides and into the letters', () => {
    let asked = 0
    const all = play(75, () => ({}), { from: 10, admit: () => { asked++; return true } })
    expect(dark(all[10])).toBe(true)
    expect(hits(all.slice(0, 42)).length).toBeGreaterThanOrEqual(10)
    expect(Math.max(...all.slice(12, 42).map(alive))).toBeGreaterThan(3)
    expect(all.filter(f => f.drop)).toHaveLength(1)
    const him = all.slice(12, 40).flatMap(f => [f.touch.slice(0, 3), f.touch.slice(4, 7)]).filter(q => q[2] > .1)
    expect(Math.min(...him.map(q => q[0]))).toBeCloseTo(-.55, 1) // on the left shoulder and on the right one, and never on the face
    expect(Math.max(...him.map(q => q[0]))).toBeCloseTo(.55, 1)
    for (const [, y] of him) expect(y).toBeLessThan(.45)
    expect(asked).toBeLessThan(3) // the ⚡ drop has paid; only the waves after it ask
  })

  test('in the hold every kick is a volley, and between them it is never dark for long', () => {
    const all = play(420, n => ({ ...kicks(42, 70)(n), hats: +(n % 10 < 3) }), { from: 10 }).slice(120), at = hits(all)
    expect(at.length / 5).toBeGreaterThan(18)
    for (let k = 154 - 120; k < 260; k += 42) expect(at.filter(n => n >= k && n < k + 18).length).toBeGreaterThanOrEqual(5)
    expect(all.filter(dark).length / all.length).toBeLessThan(.06)
    for (let i = 0; i < STRIKES; i++) all.forEach((f, n) => { if (n > 20 && f.bolts[i] > .3) expect(all.slice(n - 20, n).some(q => q.bolts[i] < .1)).toBe(true) }) // and no strike stands
  })

  test('the light on the poster rises once for a volley; refused, it stays dark', () => {
    const lit = play(200, kicks(60, 150), { from: 10 }).slice(140).map(f => f.light), up = lit.filter((x, i) => i && x > lit[i - 1] + .3)
    expect(up).toHaveLength(1)
    expect(Math.max(...lit)).toBeGreaterThan(.55)
    const no = play(200, kicks(60, 150), { from: 10, admit: () => false }).slice(140)
    expect(Math.max(...no.map(f => f.light))).toBeLessThan(.21)
    expect(Math.max(...no.map(alive))).toBeGreaterThan(2)
    for (const f of no) expect(f.lamps.length).toBe(8 * LAMPS)
  })

  test('released, it is over: no strike, and nothing burns when the letters are home', () => {
    const all = play(180, kicks(60, 40), { from: 10, to: 90 })
    expect(all.slice(125).every(dark)).toBe(true)
    expect(all[92].charge).toBeGreaterThan(.5)
    expect(all[179].charge).toBeLessThan(.01)
  })

  test('a build sends thin strikes into the letters, sooner every time, and spares him', () => {
    const all = play(500, () => ({ build: 1 }), { admit: () => { throw Error('no light to ask for') } }), at = hits(all)
    expect(at.filter(n => n < 60).length).toBeGreaterThan(3)
    expect(at.filter(n => n > 430).length).toBeGreaterThan(1.5 * at.filter(n => n < 70).length)
    expect(all.every(f => f.light < .13 && f.touch.every(x => x === 0))).toBe(true)
  })

  test('he walks out while it burns: nothing touches him any more, and the storm goes on', () => {
    const storm = teslaStorm(), all = Array.from({ length: 60 }, (_, n) => { const s = storm({ ...quiet, drop: +(n < 6), reveal: Math.min(1, n * DT / .25) }, poster(1, n < 8 ? person : null), undefined); return { wrote: s.wrote.length, touch: s.touch[2] } })
    expect(all[7].touch).toBeGreaterThan(.3)
    expect(all.slice(8).every(f => f.touch === 0 && Number.isFinite(f.wrote))).toBe(true)
    expect(all.slice(8, 30).some(f => f.wrote > 0)).toBe(true)
  })

  test('nobody there: every strike finds a letter, and the same drums give the same picture', () => {
    const [a, b] = [0, 1].map(() => play(160, kicks(60, 40), { from: 10, who: null }))
    expect(a.every(f => f.touch.every(x => x === 0))).toBe(true)
    expect(hits(a).length).toBeGreaterThan(20)
    expect(a[159].sum).toBe(b[159].sum)
    expect(a.flatMap(f => [...f.pull, ...f.lamps]).every(Number.isFinite)).toBe(true)
  })
})

test('the outline comes from the picture to the stage, also through a mirror', () => {
  const data = new Uint8Array(320 * 180)
  for (let y = 60; y < 180; y++) data.fill(255, 320 * y + 80, 320 * y + 160) // a quarter to the middle of the picture
  const bits = { w: 320, h: 180, data }, straight = contour(bits, [.5, 1, .5, 0]), mirror = contour(bits, [-.5, 1, .5, 0])
  expect(straight[0]).toBeNull()
  expect(straight[40]![0]).toBeCloseTo(1 - 2 * 40.5 / 64)
  expect(straight[40]!.slice(1)).toEqual([-1, 0])
  expect(mirror[40]!.slice(1).map(x => x + 0)).toEqual([0, 1])
})

test('only shoulders and arms above the word are struck', () => {
  const p = poster(1), rows = body(p)
  expect(rows.length).toBeGreaterThan(5)
  for (const row of rows) { expect(person[row]![0]).toBeLessThan(.45); expect(person[row]![0]).toBeGreaterThan(sheet(p, 0, 224)[1]) }
  expect(body(poster(1, null))).toEqual([])
})
