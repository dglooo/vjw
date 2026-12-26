// plan_scenes_wave3.md S0.1: the sampler's pure seam on synthetic masks (count, support, determinism, the density
// ratio, raster order) and the animals' data (every set id resolves to a drawable path). The rasteriser itself needs
// a 2D canvas: that is the browser check (the readability sheet). S0.2: the morph clock (`morphStep`), creatures'
// pure seam, and creatures' def against its built-in scene.
import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from '../bind'
import type { ManualDrop } from '../frame'
import { ANIMALS, SETS } from './animals'
import { BUILTIN } from './builtin'
import { creaturePoints, creatures, creaturesN } from './creatures'
import { morphStep, morphSweep, sampleMask, stagger, type Morph } from './shapes'

vi.mock('../gl/engine', () => ({})) // takes the page's canvas + WebGL at import; the def needs neither

const W = 16
const H = 16
/** The texel a sample sits on. */
const texel = (xy: Float32Array, i: number) => Math.floor(xy[2 * i + 1] * H) * W + Math.floor(xy[2 * i] * W)
/** A 16×16 mask: rows 2–5 at 96, rows 9–12 at 255 (equal areas), a hole at (7, 10); the rest empty. */
const mask = () => {
  const m = new Uint8Array(W * H)
  m.fill(96, 2 * W, 6 * W)
  m.fill(255, 9 * W, 13 * W)
  m[10 * W + 7] = 0
  return m
}

test('sampleMask: n samples in [0, 1), every one on a non-zero texel', () => {
  const m = mask()
  const n = 5000
  const xy = sampleMask(m, W, H, n)
  expect(xy.length).toBe(2 * n)
  for (let i = 0; i < n; i++) {
    expect(xy[2 * i] >= 0 && xy[2 * i] < 1 && xy[2 * i + 1] >= 0 && xy[2 * i + 1] < 1).toBe(true)
    expect(m[texel(xy, i)]).toBeGreaterThan(0)
  }
})

test('sampleMask: same seed → same points; another seed → other points', () => {
  const m = mask()
  expect(sampleMask(m, W, H, 500, 7)).toEqual(sampleMask(m, W, H, 500, 7))
  expect(sampleMask(m, W, H, 500)).toEqual(sampleMask(m, W, H, 500, 1)) // the default seed
  expect(sampleMask(m, W, H, 500, 8)).not.toEqual(sampleMask(m, W, H, 500, 7))
})

test('sampleMask: a 255 region draws ≈ 2.7× an equal-area 96 region', () => {
  const m = mask()
  m[10 * W + 7] = 255 // no hole here: the areas are equal
  const n = 20000
  const xy = sampleMask(m, W, H, n)
  let grey = 0
  let white = 0
  for (let i = 0; i < n; i++) {
    if (m[texel(xy, i)] === 255) white++
    else grey++
  }
  expect(grey + white).toBe(n)
  expect(white / grey).toBeGreaterThan((255 / 96) * 0.85)
  expect(white / grey).toBeLessThan((255 / 96) * 1.15)
})

test('sampleMask: raster order — the texel index never decreases, and index i is the i/n mass quantile', () => {
  const m = mask()
  const n = 3000
  const xy = sampleMask(m, W, H, n)
  for (let i = 1; i < n; i++) expect(texel(xy, i)).toBeGreaterThanOrEqual(texel(xy, i - 1))
  // The 96 rows hold 96 / (96 + 255) of the mass (the hole's 255 aside): the last sample on them sits at that quantile.
  const total = m.reduce((s, v) => s + v, 0)
  let lastGrey = 0
  for (let i = 0; i < n; i++) if (m[texel(xy, i)] === 96) lastGrey = i
  expect(Math.abs((lastGrey + 1) / n - (96 * 4 * W) / total)).toBeLessThan(2 / n)
})

test('animals: every set id is an animal with a path to draw; the first set is spirit [wolf, eagle]', () => {
  expect(SETS[0]).toEqual({ name: 'spirit', ids: ['wolf', 'eagle'] })
  for (const set of SETS) {
    expect(set.ids.length).toBeGreaterThan(0)
    for (const id of set.ids) expect(ANIMALS[id]?.d || ANIMALS[id]?.lines, `${set.name}: ${id}`).toBeTruthy()
  }
})

test('Chase: extended panther, pigmented eyes and paired high antler tips', () => {
  const [cat, stag] = SETS[1].ids.map(id => creaturePoints(id, 4096))
  expect(cat.some((x, i) => i % 4 === 0 && x < -1.2)).toBe(true)
  expect(cat.some((x, i) => i % 4 === 0 && x > 1 && cat[i + 1] < -.4)).toBe(true)
  expect(cat.some((ink, i) => i % 4 === 3 && ink >= 2)).toBe(true)
  for (const side of [-1, 1]) {
    expect(stag.some((x, i) => i % 4 === 0 && side * x > .6 && stag[i + 1] > .7 && stag[i + 3] >= 1)).toBe(true)
  }
})

test('Abyss: full-width shark with eye pigment, deep jellyfish with trailing strands', () => {
  const [shark, jelly] = SETS[2].ids.map(id => creaturePoints(id, 4096))
  const channel = (points: Float32Array, k: number) => points.filter((_, i) => i % 4 === k)
  expect(Math.min(...channel(shark, 0))).toBeLessThan(-1.1)
  expect(Math.max(...channel(shark, 0))).toBeGreaterThan(1.1)
  expect(Math.max(...channel(shark, 3))).toBeGreaterThanOrEqual(2)
  expect(Math.min(...channel(jelly, 1))).toBeLessThan(-.65)
  expect(Math.max(...channel(jelly, 2))).toBeGreaterThan(.5)
})

const M0: Morph = { from: 0, to: 0, mix: 1, slot: NaN, dur: 1 } // creatures' start: the first animal, settled, no count yet

const hand = (action?: ManualDrop['action'], owned = false): ManualDrop => ({ action, owned, reversible: false, active: false })

test.each([0, 1])('D4 a pair can return to animal %i mid-switch, reopen and return after settling', from => {
  const to = 1 - from
  const start = hand('start')
  let m = morphStep({ ...M0, from, to: from }, 2, true, 4, 32, .03, start)
  expect(m).toMatchObject({ from, to, mix: 0, dur: .12 })
  expect(start.active).toBe(true)
  const held = hand(undefined, true)
  m = morphStep(m, 2, false, 4, 0, .03, held) // held high, loose cloud pauses the clock
  expect(held.active).toBe(true)
  expect(m.mix).toBeCloseTo(.25)
  const release = hand('release', true)
  m = morphStep(m, 2, true, 4, 0, .03, release) // even a coincident edge cannot advance twice
  expect(m).toMatchObject({ from: to, to: from, mix: .75, dur: .12 })
  expect(release).toMatchObject({ reversible: true, active: false })
  m = morphStep(m, 2, true, 4, 32, .03, hand('start'))
  expect(m).toMatchObject({ from, to, mix: .25 })
  const settled = hand(undefined, true)
  m = morphStep(m, 2, false, 5, 32, .2, settled)
  expect(m.mix).toBe(1)
  expect(settled.active).toBe(true)
  expect(morphStep(m, 2, false, 5, 32, .03, hand('release', true)))
    .toMatchObject({ from: to, to: from, mix: 0, dur: .12 })
})

test('D4 reversing a sweep preserves each point’s spring target and staggered position', () => {
  const points = (m: Morph) => {
    const { a, b, mix } = morphSweep(m, m.from, m.to)
    return [0, .1, .25, .7, .99].map(t => [t < mix ? b : a, a + (b - a) * stagger(mix, t)])
  }
  const start = morphStep(M0, 2, true, 0, 32, .03, hand('start'))
  const opening = morphStep(start, 2, false, 0, 32, .03, hand(undefined, true))
  const turning = morphStep(opening, 2, false, 0, 32, .03, hand('release', true))
  expect(points(turning)).toEqual(points(opening))
  const closing = morphStep(turning, 2, false, 0, 32, .015)
  expect(points(closing)[0][1]).toBeLessThan(points(turning)[0][1])
  expect(points(morphStep(closing, 2, true, 0, 32, .03, hand('start')))).toEqual(points(closing))
})

test.each([0, 1])('O5 manual holds past 32 bars and ignores new pulses until released to %i', from => {
  const launch = hand('start')
  let m = morphStep({ ...M0, from, to: from }, 2, true, 2, 32, .03, launch)
  for (const [bar, next] of [[35, false], [36, true], [70, false]] as const) {
    const held = hand(undefined, true)
    m = morphStep(m, 2, next, bar, 32, .2, held)
    expect(m).toMatchObject({ from, to: 1 - from, mix: 1 })
    expect(held).toMatchObject({ active: true, busy: true })
  }
  expect(launch).toMatchObject({ active: true, busy: true })
  const release = hand('release', true)
  m = morphStep(m, 2, true, 70, 32, .03, release)
  expect(release).toMatchObject({ active: false, busy: true })
  const closing = hand()
  m = morphStep(m, 2, true, 70, 32, .06, closing)
  expect(m).toMatchObject({ to: from, mix: .5 })
  expect(closing.busy).toBe(true)
  const done = hand()
  m = morphStep(m, 2, false, 71, 32, .06, done)
  expect(done.busy).toBeFalsy()
  expect(morphStep(m, 2, false, 102, 32, .05, hand())).toMatchObject({ to: 1 - from, dur: 1.5 })
})

test('D4 a denied edge stays available and a changed set cannot inherit the release', () => {
  const denied = hand('start')
  morphStep(M0, 2, false, 0, 32, .05, denied)
  expect(denied).toMatchObject({ reversible: true, active: false })
  const m = morphStep(M0, 2, true, 2, 32, .05, hand('start'), 2)
  const changed = hand('release', true)
  expect(morphStep(m, 2, false, 3, 32, .05, changed, 1).to).toBe(1)
  expect(changed.active || changed.busy).toBeFalsy()
  expect(morphStep(m, 2, false, 3, 32, .05, hand('release'), 2).to).toBe(1)
  const many = hand('start')
  expect(morphStep(M0, 3, true, 0, 32, .05, many).to).toBe(1)
  expect(many).toMatchObject({ reversible: false, active: false })
})

test('O5 automatic ownership lasts through scatter, the resumed hold and the calm return only', () => {
  let m = M0
  function step(bar: number, dt: number, next = false, loose = false) {
    const auto = hand()
    m = morphStep(m, 2, next, bar, 32, dt, auto, 2, loose)
    expect(auto.active).toBe(false)
    return auto.busy
  }
  expect(step(2, .03, true)).toBe(true)
  expect(step(3, .2)).toBe(true)
  expect(step(31, .2, false, true)).toBe(true)
  expect(step(42, .2)).toBe(true)
  expect(step(73, .2)).toBe(true)
  expect(m.to).toBe(1)
  expect(step(74, .2)).toBe(true)
  expect(m).toMatchObject({ to: 0, mix: 0, dur: 1.5 })
  expect(step(74, 1.49)).toBe(true)
  expect(step(75, .02)).toBeFalsy()
  expect(step(106, .1)).toBeFalsy() // ordinary scheduled change
  expect(m.to).toBe(1)
})

test.each([[2, 0], [3, 32]])('O5 %i animals, hold %i: a one-shot occupies just its visible sweep', (len, hold) => {
  const launch = hand(), moving = hand(), done = hand()
  let m = morphStep(M0, len, true, 2, hold, .03, launch)
  m = morphStep(m, len, false, 2, hold, .1, moving)
  m = morphStep(m, len, false, 2, hold, .03, done)
  expect(m).toMatchObject({ to: 1, mix: 1 })
  expect(launch.busy && moving.busy).toBe(true)
  expect(done.busy).toBeFalsy()
})

test.each(['start', undefined] as const)('O5 reset cancels a cached %s gesture even on a fresh pulse', action => {
  const m = morphStep(M0, 2, true, 0, 32, .03, hand(action))
  const reset = { ...hand(), reset: true }
  const fresh = morphStep(m, 2, true, 90, 32, .03, reset)
  expect(reset.active || reset.busy).toBeFalsy()
  expect(fresh).toMatchObject({ to: 0, mix: 1, slot: 90 })
  const steady = hand()
  morphStep(fresh, 2, false, 91, 32, .03, steady)
  expect(steady.busy).toBeFalsy()
})

test('morphStep: an edge slams to the next animal and wraps at len; mix reaches 1 after SLAM', () => {
  let m = morphStep(M0, 2, true, 3, 16, 1 / 60)
  expect(m).toEqual({ from: 0, to: 1, mix: 0, slot: 3, dur: 0.12 })
  for (let i = 0; i < 7; i++) m = morphStep(m, 2, false, 3, 16, 1 / 60) // 0.117 s: not yet
  expect(m.mix).toBeLessThan(1)
  m = morphStep(m, 2, false, 3, 16, 1 / 60) // 0.133 s ≥ SLAM
  expect(m.mix).toBe(1)
  expect(morphStep(m, 2, true, 3, 16, 1 / 60)).toMatchObject({ from: 1, to: 0, mix: 0 }) // the next edge wraps
})

test('morphStep: hold 16 morphs calmly once per 16 bars, over PHASE; hold 0 never does; no edge, no change', () => {
  const run = (hold: number) => { // 40 bars at 8 frames a bar
    let m = M0
    let n = 0
    for (let i = 0; i <= 320; i++) {
      const was = m.to
      m = morphStep(m, 2, false, i / 8, hold, 0.2)
      if (m.to !== was) n++
    }
    return n
  }
  expect(run(16)).toBe(2) // into bars 16 and 32
  expect(run(0)).toBe(0)
  const still = morphStep(M0, 2, false, 0, 16, 0.2) // the count starts at bar 0
  expect(morphStep(still, 2, false, 15.9, 16, 0.2)).toEqual(still) // settled, inside the hold: nothing moves
  let m = morphStep(still, 2, false, 16, 16, 0.2)
  expect(m).toEqual({ from: 0, to: 1, mix: 0, slot: 16, dur: 1.5 })
  for (let i = 0; i < 7; i++) m = morphStep(m, 2, false, 16.1, 16, 0.2) // 1.4 s: not yet
  expect(m.mix).toBeLessThan(1)
  expect(morphStep(m, 2, false, 16.1, 16, 0.2).mix).toBe(1) // 1.6 s ≥ PHASE
})

test('morphStep: the hold counts from the last switch; an unset count, hold 0 and a restarted grid start it anew, without a morph', () => {
  let m = morphStep(M0, 2, false, 40, 16, 0.1) // a scene cut to at bar 40 opens on its first animal
  expect(m).toEqual({ ...M0, slot: 40 })
  m = morphStep(m, 2, false, 47, 0, 0.1) // off (creatures: the build's loose cloud)
  m = morphStep(m, 2, false, 60, 16, 0.1) // back on 20 bars after the cut: not made up for
  expect(m).toEqual({ ...M0, slot: 60 })
  m = morphStep(m, 2, true, 70, 16, 0.1) // the drop slams…
  expect(m).toMatchObject({ to: 1, slot: 70 })
  expect(morphStep(m, 2, false, 85.9, 16, 0.1).to).toBe(1) // …and its animal holds 16 bars from there
  expect(morphStep(m, 2, false, 86, 16, 0.1)).toMatchObject({ from: 1, to: 0, dur: 1.5 })
  expect(morphStep(m, 2, false, 2, 16, 0.1)).toMatchObject({ to: 1, slot: 2 }) // the grid restarted: counted from its bar
})

test('stagger: 0 at mix 0', () => {
  for (const t of [0, 0.1, 0.37, 0.5, 0.9, 0.999]) expect(stagger(0, t)).toBe(0)
})

test('stagger: 1 at mix 1', () => {
  for (const t of [0, 0.1, 0.37, 0.5, 0.9, 0.999]) expect(stagger(1, t)).toBe(1)
})

test('stagger: monotone in mix, within [0, 1]', () => {
  for (const t of [0, 0.2, 0.7, 0.99]) {
    let prev = -1
    for (let m = 0; m <= 1.0001; m += 0.025) {
      const s = stagger(Math.min(1, m), t)
      expect(s).toBeGreaterThanOrEqual(prev)
      expect(s).toBeLessThanOrEqual(1)
      prev = s
    }
  }
})

test('stagger: a later t starts later — ahead of the late point whenever both can move', () => {
  for (const m of [0.15, 0.3, 0.5, 0.7, 0.9]) {
    expect(stagger(m, 0.9)).toBeLessThan(stagger(m, 0.1)) // the early point (t 0.1) is ahead of the late one (t 0.9)
    expect(stagger(m, 0.1)).toBeGreaterThan(0) // m > 0.1: the early point is already moving
    expect(stagger(0.05, 0.1)).toBe(0) // m ≤ t: a point has not started
  }
})

test('creatures: builtin:spirit is starred and repeats the def bind on real sources; set lists SETS; a tile runs a tenth of the points', () => {
  const d = BUILTIN.find((x) => x.id === 'builtin:spirit')!
  const gen = d.layers[0].gen
  expect(d.star).toBe(true)
  expect(gen.ref).toBe(creatures.id)
  expect(gen.bind).toEqual(creatures.bind)
  for (const [name, b] of Object.entries(creatures.bind!)) {
    expect(creatures.inputs.some((i) => i.name === name), name).toBe(true)
    expect(SOURCE_IDS).toContain(b.source)
  }
  expect(creatures.inputs[0]).toMatchObject({ name: 'set', type: 'long', labels: SETS.map((s) => s.name) })
  expect(creaturesN([320, 180])).toBe(Math.round(creaturesN() / 10))
})
