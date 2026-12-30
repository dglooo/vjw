import { describe, expect, test } from 'vitest'
import { SLOTS, STRIDE } from '../three/volt/tree'
import { djType } from './atletikaMotion'
import { body, BOLTS, contour, face, GREAT, sheet, teslaStorm, TREES, type Beat, type Poster } from './teslaStorm'

const DT = 1 / 60, quiet: Beat = { dt: DT, pace: 1, bpm: 174, kick: 0, snare: 0, hats: 0, bass: 0, build: 0, drop: 0, reveal: 0 }
// A person 1.1 wide at the shoulders and .3 at the head, in the middle of the stage.
const person = Array.from({ length: 64 }, (_, i) => { const y = 1 - i / 32, half = y > .45 ? .15 : .55; return y > .95 ? null : [y, -half, half] as const })
const poster = (reveal: number, who: Poster['person'] = person): Poster => ({ aspect: 16 / 9, ...djType(reveal, 0, 0), person: who })
const slot = (i: number) => 4 * (i % TREES * SLOTS + (i / TREES | 0))
/** The scene as the app drives it: `at` changes the drums by frame, D goes down in frame `from` and up in frame `to`. */
function play(frames: number, at: (n: number) => Partial<Beat>, { from = Infinity, to = Infinity, admit = (): boolean => true, who = person as Poster['person'] } = {}) {
  const storm = teslaStorm()
  let reveal = 0
  return Array.from({ length: frames }, (_, n) => {
    reveal = Math.min(1, Math.max(0, reveal + (n > from && n <= to ? DT / .25 : -DT / .9)))
    const s = storm({ ...quiet, drop: +(n >= from && n < from + 6), reveal, ...at(n) }, poster(reveal, who), admit)
    const lights = Array.from({ length: BOLTS }, (_, i) => s.arc[slot(i)])
    const small = s.arc.filter((x, k) => k % 4 === 0 && (k / 4 | 0) % SLOTS > 1 && x > 0).length
    return { lights, small, great: s.great, wrote: s.wrote.length, touch: [...s.touch], run: s.run.slice(), pull: s.pull.slice(), data: s.trees.map(t => t.data), sparks: s.hit.filter((x, k) => k % 4 === 2 && x > -1 && x < .02 && s.hit[k + 1] > 0).length }
  })
}
const kicks = (every: number, first = 0) => (n: number) => ({ kick: +(n >= first && (n - first) % every < 3) })

describe('the current of DJ Тесла 2', () => {
  test('keeps no clock of its own: without drums nothing burns, and every drum has its arc', () => {
    expect(play(240, () => ({})).every(f => f.small === 0 && f.wrote === 0 && f.lights.every(x => x === 0))).toBe(true)
    expect(play(240, () => ({ bass: .5 })).filter(f => f.small).length).toBeGreaterThan(100) // a loud bass keeps the edges alive
    for (const drum of ['kick', 'snare', 'hats'] as const) {
      const all = play(90, n => ({ [drum]: +(n === 20) }))
      expect(all.slice(0, 20).every(f => !f.small)).toBe(true)
      expect(all[22].small).toBeGreaterThan(0)
      expect(all[89].small).toBe(0) // and it is over
      expect(all.every(f => f.lights.every(x => x === 0))).toBe(true) // the bundles wait for the drop
    }
  })

  test('at rest the small arcs on the front of the letters keep off his face', () => {
    // As large as in the camera: the chin is lower than the tops of the letters.
    const p = poster(0, person.map(r => r && (r[0] > .3 ? [r[0], -.22, .22] : r))), on = face(p), top = sheet(p, 0, 224)[1], storm = teslaStorm(), at: [number, number, number][] = []
    expect([[0, .7, 0], [0, .3, 0], [.25, .7, 0], [0, .97, 0]].map(q => on(q as [number, number, number]))).toEqual([true, false, false, false])
    for (let n = 0; n < 1200; n++) {
      const s = storm({ ...quiet, bass: .5, kick: +(n % 21 < 3), snare: +(n % 34 < 3), hats: +(n % 9 < 3) }, p, () => true)
      for (const [tree, start, count] of s.wrote) for (let i = start; i < start + count; i++) at.push([...s.trees[tree].data.subarray(i * STRIDE, i * STRIDE + 3)] as [number, number, number])
    }
    const front = at.filter(q => q[1] < top)
    expect(front.length).toBeGreaterThan(2000)
    expect(front.filter(on).length / front.length).toBeLessThan(.002)
  })

  test('the drop strikes with all six, one behind the other, on the person and on the letters', () => {
    let asked = 0
    const all = play(60, () => ({}), { from: 10, admit: () => { asked++; return true } })
    expect(all[10].lights).toEqual([0, 0, 0, 0, 0, 0])
    expect(all[11].lights[0]).toBeGreaterThan(.5)
    expect(all[24].lights.every(x => x > .3)).toBe(true)
    expect(all.filter(f => f.great)).toHaveLength(1)
    expect(asked).toBe(0) // the ⚡ drop has paid
    const { touch } = all[50] // left on the left shoulder, right on the right one, and neither on the face
    expect(touch[0]).toBeCloseTo(-.55, 1)
    expect(touch[4]).toBeCloseTo(.55, 1)
    for (const y of [touch[1], touch[5]]) expect(y).toBeLessThan(.45)
    expect(touch[4 * (GREAT - 1) + 2]).toBe(0) // the third one goes for a letter
  })

  test('in the hold a kick sends one great bundle another way; the next great strike waits for its phrase and asks', () => {
    let asked = 0
    const all = play(420, kicks(60, 40), { from: 10, admit: () => { asked++; return true } })
    const struck = all.map((f, n) => n > 30 && f.wrote > 1 ? n : 0).filter(Boolean)
    expect(struck.slice(0, 2)).toEqual([40, 100])
    expect(all.flatMap((f, n) => f.great ? [n] : [])).toEqual([11, 220, 400]) // 7.5 beats at 174 BPM, and then the next kick
    expect(asked).toBe(2)
    for (const f of all.slice(60)) expect(Math.min(...f.lights)).toBeGreaterThan(.25) // the storm never thins out
  })

  test('a great strike that the flash budget refuses is no flash, and no hole in the storm either', () => {
    const after = (yes: boolean) => play(260, kicks(60, 40), { from: 10, admit: () => yes }).slice(212).map(f => f.lights[0])
    expect(Math.max(...after(true))).toBeGreaterThan(.95)
    expect(Math.max(...after(false))).toBeLessThan(.62)
    expect(Math.min(...after(false))).toBeGreaterThan(.5)
  })

  test('released, the current tears and is gone when the letters are home', () => {
    const all = play(180, kicks(60, 40), { from: 10, to: 90 })
    expect(all[91].lights[0]).toBeGreaterThan(.2)
    expect(all[91].sparks).toBeGreaterThan(0)
    expect(all[150].lights).toEqual([0, 0, 0, 0, 0, 0])
  })

  test('a build sends two leaders for him that never arrive', () => {
    const all = play(400, () => ({ build: 1 })), fronts = all.map(f => f.lights[0])
    expect(Math.max(...fronts)).toBeGreaterThan(.25)
    expect(Math.max(...fronts)).toBeLessThan(.46)
    expect(all.every(f => f.lights.slice(2).every(x => x === 0))).toBe(true)
  })

  test('he walks out: what stood on him finds the letters at once', () => {
    const storm = teslaStorm(), frame = (n: number) => storm({ ...quiet, drop: +(n < 6), reveal: Math.min(1, n * DT / .25) }, poster(1, n < 90 ? person : null), () => true)
    const all = Array.from({ length: 120 }, (_, n) => { const s = frame(n); return { on: [0, 1].map(i => s.run[slot(i) + 3] >= 2), wrote: s.wrote.length } })
    expect(all[89].on).toEqual([false, false])
    expect(all[91].on).toEqual([true, true])
    expect(all.slice(92).every(f => !f.wrote)).toBe(true)
  })

  test('nobody there: every bundle ends on a letter, and the same drums give the same picture', () => {
    const [a, b] = [0, 1].map(() => play(120, kicks(60, 40), { from: 10, who: null }))
    expect(a[60].touch.every(x => x === 0)).toBe(true)
    expect([0, 1, 2, 3, 4, 5].every(i => a[60].run[slot(i) + 3] >= 2)).toBe(true) // red-hot where it enters the steel
    expect(a[119].data.map(d => d.reduce((s, x) => s + x, 0))).toEqual(b[119].data.map(d => d.reduce((s, x) => s + x, 0)))
    expect(a.flatMap(f => [...f.pull]).every(Number.isFinite)).toBe(true)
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
