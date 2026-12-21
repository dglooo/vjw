import { expect, test } from 'vitest'
import { irisCharge, irisDischarge, irisPortrait } from './irisCoreMotion'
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
