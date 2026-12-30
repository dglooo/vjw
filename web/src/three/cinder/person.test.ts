import { expect, test } from 'vitest'
import { person, type Sight } from './person'

const body = { area: .24, cx: .48, cy: .66, box: [.24, .12, .72, 1] }
const sight = (more: Partial<Sight> = {}, stats: Partial<Sight['stats']> = {}): Sight => ({ stats: { ...body, ...stats }, aspect: 16 / 9, cut: 1, frame: 0, media: 0, ...more })
/** A camera of 30 pictures a second under a stage of `hz`. `see` says what it shows at a time, or null for no camera. */
function film(see: (t: number) => Sight | null, seconds: number, hz = 60) {
  const find = person()
  return Array.from({ length: Math.round(seconds * hz) }, (_, i) => {
    const t = i / hz, s = see(t), n = Math.floor(t * 30 + 1e-6)
    return find(t, s && { ...s, frame: n, media: n / 30 })
  })
}
const swaps = (takes: ReturnType<typeof film>) => takes.flatMap((t, i) => t.swap && i ? [i] : [])

test('a person is as large near the camera as far from it, and stands in the middle', () => {
  const [near, far] = [sight({}, { area: .4, cx: .3 }), sight({}, { area: .1, cx: .7 })].map(s => film(() => s, .1).at(-1)!)
  for (const [who, cx, area] of [[near, .3, .4], [far, .7, .1]] as const) {
    const [mx, my, x0, y0] = who.place
    expect(cx * mx + x0).toBeCloseTo(0)
    expect(.66 * my + y0).toBeCloseTo(who.up)
    expect(area * mx * -my).toBeCloseTo(.36)
  }
  // Cut off by the frame, a body stands in the smoke; with its feet in the picture it stands on the ground.
  expect(near.up).toBeCloseTo(1.32)
  expect(film(() => sight({}, { area: .1, cy: .5, box: [.4, .1, .6, .9] }), .1).at(-1)!.low).toBeCloseTo(0)
})

test('a person who is there from the first frame is live at once, and nothing swaps', () => {
  const takes = film(() => sight(), 2)
  expect(takes.every(t => t.live && !t.lost)).toBe(true)
  expect(swaps(takes)).toEqual([])
})

test('the ash lets go of one body before it takes the next, both ways, and forgives a short gap', () => {
  const at = (t: number) => t > 1 && t < 4 && !(t > 2.4 && t < 3.2) || t > 7 ? sight() : null
  for (const hz of [30, 60]) {
    const takes = film(at, 10, hz), turns = swaps(takes)
    expect(turns.map(i => takes[i].live)).toEqual([true, false, true]) // the gap of .8 s did not count
    expect(takes.slice(2.5 * hz, 3.1 * hz).some(t => t.fresh)).toBe(false) // and the ash kept the last pose in it
    for (const i of turns) {
      expect(takes[i].lost).toBeGreaterThan(.95)
      expect(takes[i].fresh).toBe(true)
    }
    expect(takes.filter(t => t.let)).toHaveLength(3)
    takes.forEach((t, i) => i && expect(Math.abs(t.lost - takes[i - 1].lost)).toBeLessThan(2.2 / hz))
  }
})

test('another camera is another body at once; an empty picture is nobody', () => {
  const takes = film(t => t < 2 ? sight() : sight({ cut: 2 }, { cx: .8 }), 3), [cut, ...more] = swaps(takes)
  expect([takes[cut].live, cut, more]).toEqual([true, 120, []])
  expect(.8 * takes[cut].place[0] + takes[cut].place[2]).toBeCloseTo(0) // no glide from the old place
  expect(film(() => sight({}, { area: 0, cx: 0, cy: 0, box: [0, 0, 0, 0] }), 1).some(t => t.live)).toBe(false)
})

test('the way between two pictures is shared out over the frames of the stage, never more than once', () => {
  for (const hz of [30, 60, 144]) {
    const takes = film(() => sight(), 3, hz).slice(hz)
    expect(takes.filter(t => t.fresh).length / 60).toBeCloseTo(1, 1)
    expect(takes.reduce((sum, t) => sum + t.carry[0], 0) / 60).toBeCloseTo(1, 1)
    expect(Math.max(...takes.map(t => t.carry[0]))).toBeLessThanOrEqual(1)
  }
})

test('the arm that reaches out stays whole, also in a mirror', () => {
  const out = { box: [.05, .12, .62, 1] }
  expect(film(() => sight({}, out), .1).at(-1)!.torn).toBe(1)
  expect(film(() => sight({ aspect: -16 / 9 }, out), .1).at(-1)!.torn).toBe(-1)
})
