import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { BONES, LEG, place } from '../twice/skeleton'
import { walk, sole } from './walker'
import { score } from './score'

const rest = { hold: 3, bars: 2, rate: 1, kick: 0, hats: 0, snare: 0, subBody: 0, bass: 0, sub: 0, drop: 0, build: 0 }
function film(hz = 60) {
  const next = score()
  let i = -1, owned = false
  return (change: Partial<typeof rest> = {}, action?: ManualDrop['action'], silent = false, reset = false) => {
    const now = ++i / hz, beat = 2 * now, v = { ...rest, drop: +(action === 'start'), ...change }
    const manualDrop: ManualDrop = { action, owned, active: false, reversible: false, reset }
    const music = { manualDrop, now, dt: 1 / hz, silent, kick: v.kick, bass: v.bass, energy: .7 }
    const shot = next(now, { beat, bar: beat / 4, bpm: 120, confidence: 1 }, music, v)
    owned = manualDrop.active
    return { ...shot, hand: manualDrop }
  }
}

test.each([30, 60])('D survives silence, visits all five setups, releases and reverses from the current bend at %i Hz', hz => {
  const frame = film(hz)
  frame()
  const hit = frame({}, 'start')
  expect(hit.curl).toBeGreaterThan(.5)
  let t = hit
  for (let i = 1; i <= hz * 20; i++) {
    t = frame({ drop: +(i === 8 * hz) }, undefined, true)
    expect(t.hand.active).toBe(true)
    expect(t.shot).toBe(Math.floor(i / (hz * 4)))
    if (i >= hz * .2) expect(t.curl).toBe(1)
  }
  expect(t.sim).toBeGreaterThan(18)
  expect(frame({}, 'release').curl).toBe(t.curl)
  for (let i = 0; i < Math.round(hz * .48); i++) t = frame()
  expect(t.hand.busy).toBe(true)
  expect(t.curl).toBeLessThan(.5)
  expect(frame({}, 'start').curl).toBe(t.curl)
  const rise = frame()
  expect(rise.curl).toBeGreaterThan(t.curl)
  expect(frame({}, 'release').curl).toBe(rise.curl)
  for (let i = 0; i < Math.ceil(hz * .72); i++) t = frame({ drop: 1 })
  expect(t.curl).toBe(0)
  expect(t.foot).toBe(0)
  expect(t.hand.busy).toBeFalsy()
})

test('ignore a high level on entry, let an automatic gesture own its return, and clear a manual hold on seek', () => {
  const frame = film()
  for (let i = 0; i < 35; i++) expect(frame({ drop: 1 }).curl).toBe(0)
  frame()
  let t = frame({ drop: 1 })
  expect(t.open).toBe(true)
  expect(t.hand.active).toBe(false)
  for (let i = 1; i < 90; i++) t = frame()
  expect(t.open).toBe(true)
  t = frame()
  expect(t.open).toBe(false)
  expect(t.hand.busy).toBe(true)
  for (let i = 0; i < 60; i++) t = frame()
  expect(t.curl).toBe(0)
  expect(frame({}, 'start').hand.active).toBe(true)
  expect(frame({}, undefined, false, true).curl).toBe(0)
})

test('a live change of bars preserves shot phase and the next cut uses the new cadence', () => {
  const frame = film()
  frame()
  let t = frame({}, 'start')
  for (let i = 0; i < 120; i++) t = frame()
  expect(t.u).toBeCloseTo(.5)
  t = frame({ bars: 16 })
  expect(t.u).toBeCloseTo(.5 + 1 / (60 * 32))
  for (let i = 0; i < 59; i++) t = frame({ bars: 1 })
  expect(t.shot).toBe(0)
  expect(frame({ bars: 1 }).shot).toBe(1)
})

test('before the drop kick, bass and hats act independently and the snare arrests matter without stopping the camera', () => {
  const frame = film()
  for (let i = 0; i < 70; i++) frame()
  const kick = frame({ kick: 1 })
  expect(kick.hit).toBe(0)
  expect(frame({ bass: 1 }).pressure).toBeGreaterThan(0)
  expect(frame({ hats: 1 }).spray).toBe(0)
  const a = frame({ snare: 1 })
  let b = a
  for (let i = 0; i < 4; i++) b = frame()
  expect(b.dip).toBeGreaterThan(.4)
  expect(b.sim).toBe(a.sim)
  expect(b.spray).toBe(a.spray)
  expect(b.eye).toBeGreaterThan(a.eye)
  expect(frame().sim).toBeGreaterThan(a.sim)
})

test('heel lands on impact, rear ankle holds its mark through the bend and the step', () => {
  const frame = film(30), bones = new Float32Array(12 * BONES)
  for (let i = 0; i < 30; i++) walk(frame({ build: 1 }), bones)
  expect(sole(bones)[1]).toBeGreaterThan(.06)
  let t = frame({ bars: 1 }, 'start')
  for (let i = 0; i < 300; i++) {
    const { back, lift } = walk(t, bones)
    const ankle = place(bones, (LEG + 5) * 12, [.1, .09, -.02])
    expect(ankle[1]).toBeCloseTo(.09, 4)
    expect(ankle[2]).toBeCloseTo(back, 4)
    if (!lift) expect(sole(bones)[1]).toBeCloseTo(0, 4)
    t = frame({ bars: 1, kick: +(i % 17 === 0) })
  }
})

test('D in the middle of the fifth shot’s stride settles the heel on the wet ground', () => {
  const frame = film(30), bones = new Float32Array(12 * BONES)
  frame()
  let t = frame({ bars: 1 }, 'start')
  for (let i = 0; i < 259; i++) t = frame({ bars: 1 })
  const raised = walk(t, bones).lift
  expect(raised).toBeGreaterThan(.08)
  expect(walk(frame({ bars: 1 }, 'release'), bones).lift).toBeCloseTo(raised)
  for (let i = 0; i < 22; i++) t = frame({ bars: 1 })
  expect(walk(t, bones).lift).toBeCloseTo(0, 4)
  expect(sole(bones)[1]).toBeCloseTo(0, 4)
})
