import { expect, test } from 'vitest'
import { irisCharge, irisDischarge, irisPortrait } from './irisCoreMotion'
import { irisRig, irisStorm } from './irisCoreStorm'
import type { MaskStats } from '../camera/smooth'

test('only a complete dive keeps the bolts active through pullback and at rest', () => {
  const partial = irisCharge(0, .81)
  expect(partial).toBeCloseTo(.5)
  expect(irisCharge(partial, 0)).toBe(0)
  let charge = irisCharge(partial, 1)
  for (const reveal of [.8, .5, .2, 0, 0]) {
    charge = irisCharge(charge, reveal)
    expect(charge).toBe(1)
  }
})

test('a kick drives a stroke and rebound, then settles even on a held level', () => {
  const step = irisDischarge()
  const hit = step(.016, 1, 0)
  expect(hit).toMatchObject({ snap: 1, flare: 0 })
  expect(step(.04, 1, 0).recoil).toBeGreaterThan(.9)
  expect(step(.08, 1, 0).recoil).toBeLessThan(-.3)
  expect(step(.5, 1, 0)).toEqual({ phase: hit.phase, recoil: 0, snap: 0, flare: 0 })
  step(.016, .4, 0)
  expect(step(.016, 1, 0).phase).not.toBe(hit.phase)
})

test('the gated snare ignites independently and a kick cannot relight its tail', () => {
  const step = irisDischarge()
  const first = step(.016, 1, 0)
  const lit = step(.016, .9, 1)
  expect(lit.phase).not.toBe(first.phase)
  expect(lit.flare).toBeGreaterThan(0)
  expect(lit.flare).toBeLessThan(1)
  const tail = step(.18, .2, .45)
  expect(tail.flare).toBeLessThan(lit.flare)
  const kick = step(.016, 1, .4)
  expect(kick.snap).toBe(1)
  expect(kick.flare).toBeLessThan(tail.flare)
  expect(step(.016, .9, 1).flare).toBeGreaterThan(kick.flare)
  expect(step(.016, 0, 0).flare).toBe(0)
})

test('lightning starts on the moving electrodes and forks only from lit joints to all twenty halo sectors', () => {
  const draw = irisStorm()
  for (const aspect of [4 / 3, 16 / 9]) {
    const rig = irisRig(1.5, aspect, 1, .95, 1.3, .9, .7)
    const [cx, cy, , reach] = rig.housing
    const data = draw(1.5, rig, 1, .7, .9)
    const lit = new Set<string>(), sectors = new Set<string>()
    for (let i = 0; i < data.length; i += 6) {
      const x = data[i], y = data[i + 1], kind = data[i + 5]
      if (!data[i + 4] || kind === 2) continue
      if (kind === 1) {
        expect(lit.has(`${x},${y}`)).toBe(true)
        expect(Math.hypot(x, y)).toBeCloseTo(.416, 6)
        const arc = Math.floor(Math.atan2(y, Math.abs(x)) / .25)
        sectors.add(`${Math.sign(x)},${arc}`)
      } else {
        if (!lit.has(`${x},${y}`)) {
          expect(Math.abs(x - .044 * (x - cx) / rig.bore[2])).toBeCloseTo(reach, 6)
          expect(y - .044 * (y - cy) / rig.bore[2]).toBeCloseTo(0, 6)
        }
        lit.add(`${data[i + 2]},${data[i + 3]}`)
      }
    }
    expect(sectors.size).toBe(20)
    expect(lit.size).toBeGreaterThan(6400)
  }
})

test('the impact sprays cool and accelerate downwards independently of later strikes', () => {
  const draw = irisStorm(), rig = irisRig(0, 16 / 9, 1, 0, 0, 0, 0)
  // The first spray has emitted all its sparks at 124 ms, before any expire.
  const head = (age: number) => {
    const data = draw(.054 + age, rig, 1, 0, 0)
    const i = data.findIndex((v, j) => j % 6 === 5 && v === 2)
    expect(i).toBeGreaterThan(0)
    return data.slice(i - 3, i)
  }
  const a = head(.124), b = head(.128), c = head(.132)
  expect(c[0] - b[0]).toBeCloseTo(b[0] - a[0], 6)
  expect(c[1] - b[1]).toBeLessThan(b[1] - a[1])
  expect(c[2]).toBeLessThan(a[2])
  // At 288 ms the replacement channel begins, while the old sparks keep moving.
  const before = head(.233999), after = head(.234)
  expect(Math.hypot(after[0] - before[0], after[1] - before[1])).toBeLessThan(.000003)
})

test('a re-strike keeps the previous tree intact at the coil and on the returning pupil', () => {
  const draw = irisStorm(), size = 480 * 6 // one trunk and three levels of connected forks
  for (const reveal of [1, 0]) {
    const rig = irisRig(.288, 16 / 9, reveal, .8, 1, .5, .5)
    const prior = draw(.28799, rig, reveal, .5, .6).slice(0, size)
    if (!reveal) expect(Math.hypot(prior[0], prior[1])).toBeCloseTo(rig.pupil, 6)
    const start = draw(.288, rig, reveal, .5, .6)
    expect(start.subarray(0, size).every((v, i) => i % 6 !== 4 || v === 0)).toBe(true)
    expect(start.subarray(size, 2 * size)).toEqual(prior)
    const tail = draw(.319, rig, reveal, .5, .6).subarray(size, 2 * size)
    expect(tail.every((v, i) => i % 6 === 4 ? v > 0 && v < prior[i] : v === prior[i])).toBe(true)
  }
})

test('a mirrored DJ keeps their proportions and centre, with no stale crop after reacquisition', () => {
  const step = irisPortrait()
  const mask: MaskStats = { cx: .3, cy: .6, area: .2, box: [.1, .2, .6, .86] }
  const [x, y, cx, cy] = step(mask, 2, true, 0)!
  expect(x).toBeCloseTo(-.5)
  expect(cx).toBeCloseTo(.3)
  expect(cy + .085 * y).toBeCloseTo(.2)
  expect(cy - .575 * y).toBeCloseTo(.86)
  mask.cx = .8
  expect(step(mask, 2, true, .02)![2]).toBeLessThan(.4)
  expect(step({ ...mask, area: 0 }, 2, true, .02)).toBeNull()
  expect(step(mask, 2, false, .02)![2]).toBeCloseTo(.8)
})

test('Iris Core fits a live DJ from the bottom to just below the top in either camera orientation', () => {
  const mask: MaskStats = { cx: .32, cy: .58, area: .18, box: [.14, .17, .46, 1] }
  for (const aspect of [16 / 9, 9 / 16]) {
    for (const mirror of [false, true]) {
      const [x, y, cx, cy] = irisPortrait()(mask, aspect, mirror, 0, 16 / 9, 1)!
      expect(x * aspect).toBeCloseTo(mirror ? y : -y)
      expect(cx).toBeCloseTo(mask.cx)
      expect(cy - .5 * y).toBeCloseTo(mask.box[3])
      const crown = (mask.box[1] - cy) / y
      expect(crown).toBeGreaterThan(.45)
      expect(crown).toBeLessThan(.5)
    }
  }
})

test('a fast movement, a wide pose and a change of angle keep the entire cutout in frame', () => {
  const step = irisPortrait()
  const stage = 4 / 3, camera = 16 / 9
  const start: MaskStats = { cx: .22, cy: .58, area: .1, box: [.12, .45, .32, 1] }
  const moved: MaskStats = { ...start, cx: .75, box: [.51, .02, .96, 1] }
  const wide: MaskStats = { ...start, cx: .42, box: [0, .21, .94, .88] }
  step(start, camera, true, 0, stage, 1)
  for (const mask of [moved, wide]) {
    const [x, y, cx, cy] = step(mask, camera, true, .016, stage, 1)!
    for (const edge of [mask.box[0], mask.box[2]]) expect(Math.abs((edge - cx) / x)).toBeLessThan(stage / 2)
    expect((mask.box[1] - cy) / y).toBeLessThan(.5)
    expect(cy - .5 * y).toBeCloseTo(mask.box[3])
  }
  const fresh = irisPortrait()(start, camera, true, 0, stage, 2)!
  expect(step(start, camera, true, .016, stage, 2)).toEqual(fresh.map(v => expect.closeTo(v, 9)))
  expect(step({ ...start, area: 1 }, camera, true, .016, stage, 2)).toBeNull()
  expect(step(moved, camera, true, .016, stage, 2)![2]).toBeCloseTo(moved.cx)
})
