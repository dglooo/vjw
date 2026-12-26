import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { ambush } from './mantisMotion'

test('a build holds off patrol, then a drop strikes once and the next snare takes the other side', () => {
  const step = ambush()
  const tick = (build = 0, drop = 0, snare = 0) => step(.1, 150, build, .2, 0, snare, 0, drop)
  for (let i = 0; i < 30; i++) expect(tick(.45).trigger).toBe('')
  const hit = tick(0, 1)
  expect(hit.trigger).toBe('drop')
  for (let i = 0; i < 3; i++) tick(0, 1)
  expect(tick(0, 1).swing).toBe(1)
  for (let i = 0; i < 24; i++) expect(tick(0, 1).trigger).toBe('')
  expect(tick(0, 0, 1)).toMatchObject({ trigger: 'snare', side: -hit.side, age: 0 })
})

test('a fast bass return fires before the drums and the following global drop cannot restart the sweep', () => {
  const tick = ambush()
  for (let i = 0; i < 13; i++) tick(.1, 150, .05, .11, 0, 0, 0, 0)
  expect(tick(.1, 150, .11, .69, .58, 0, 0, 0).trigger).toBe('')
  expect(tick(.1, 150, .14, .56, 0, .68, 0, 0).trigger).toBe('')
  expect(tick(.1, 150, .3, .93, 0, 0, 0, 0).trigger).toBe('bass return')
  for (let i = 0; i < 3; i++) tick(.1, 150, .3, 1, 0, 0, 0, 0)
  expect(tick(.1, 150, 0, 1, 1, 1, 0, 1)).toMatchObject({ trigger: '', swing: 1, age: 1 })
})

test.each([9, 300])('O7 manual contact releases on frame %i without a second strike or frozen sparks', release => {
  const step = ambush()
  let owned = false
  const tick = (i: number, action?: ManualDrop['action'], reset = false) => {
    const hand = { action, owned, reset, active: false, busy: false, reversible: false }
    const build = i === 0 ? .8 : i < release && i % 2 ? .2 : 0
    const pose = step(1 / 30, 150, build, build ? 0 : 1, 0, +(i < release && i % 3 === 1), .5, +(action === 'start'), hand)
    owned = hand.active
    return { ...pose, active: hand.active, busy: hand.busy }
  }
  const start = tick(0, 'start')
  expect(start.trigger).toBe('drop')
  let pose = start
  for (let i = 1; i < release; i++) {
    pose = tick(i)
    expect(pose).toMatchObject({ active: true, busy: true, trigger: '', side: start.side })
  }
  if (release === 300) {
    expect(pose.swing).toBeCloseTo(1)
    expect(pose.sweep).toBeCloseTo(1)
    expect(pose.age).toBeGreaterThan(3.4)
    expect(pose.wind).toBeGreaterThan(70)
    expect(pose.time).toBeGreaterThan(24)
  } else expect(pose.swing).toBeLessThan(1)
  expect(tick(release, 'release')).toMatchObject({ active: false, trigger: '', swing: pose.swing, lean: pose.lean })
  const returning = tick(release + 1)
  expect(returning.swing).toBeLessThan(pose.swing)
  expect(returning.load).toBeLessThanOrEqual(pose.load)
  for (let i = 2; i < 40; i++) pose = tick(release + i)
  expect(pose).toMatchObject({ busy: false, swing: 0, lean: 0 })
  tick(release + 40, 'start')
  expect(tick(release + 41, undefined, true)).toMatchObject({ active: false, busy: false, swing: 0 })
})

test('O7 a drop or bass strike owns the final lean, while a snare and patrol stay independent', () => {
  const step = ambush()
  const hand = { action: undefined, owned: false, active: false, busy: false, reversible: false }
  const tick = (bass = 0, build = 0, snare = 0, drop = 0) => {
    hand.busy = false
    return step(.1, 150, build, bass, 0, snare, 0, drop, hand)
  }
  for (let i = 0; i < 11; i++) tick()
  expect(tick(0, 0, 1).trigger).toBe('snare')
  expect(hand.busy).toBe(false)
  for (let i = 1; i < 40; i++) tick()
  expect(tick().trigger).toBe('patrol')
  expect(hand.busy).toBe(false)
  for (let i = 0; i < 12; i++) tick(.1, .3)
  expect(tick(.9).trigger).toBe('bass return')
  for (let i = 0; i < 14; i++) tick()
  expect(hand).toMatchObject({ busy: true, active: false })
  expect(tick().lean).toBe(0)
  expect(hand.busy).toBe(false)
  expect(tick(0, 0, 0, 1).trigger).toBe('drop')
  expect(hand.busy).toBe(true)
})
