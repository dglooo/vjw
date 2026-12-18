import { expect, test } from 'vitest'
import { faceCutsMotion } from './faceCutsMotion'

test('one shutter group per accent, no rolls on held drums or during a portrait', () => {
  const step = faceCutsMotion()
  const tick = (cut = 0, reply = 0, build = 0, drop = 0, bass = 0) => step(.05, 150, cut, reply, build, drop, bass)
  const takes = () => tick().groups.map(g => g.take)
  for (let i = 0; i < 16; i++) tick(1)
  expect(takes()).toEqual([1, 0, 0, 0])
  tick(0, 1)
  expect(takes()).toEqual([1, 3, 0, 0])
  tick(0, 0, .3)
  expect(tick(0, 0, 0, 0, .9).trigger).toBe('bass return')
  for (let i = 0; i < 12; i++) tick(i % 2)
  expect(tick(0, 0, 0, 1)).toMatchObject({ trigger: '', join: 1 })
  expect(takes()).toEqual([1, 3, 0, 0])
  for (let i = 0; i < 60; i++) tick()
  expect(tick().join).toBe(0)
  expect(tick(0, 0, 0, 1).trigger).toBe('drop')
  for (let i = 0; i < 80; i++) expect(tick(0, 0, 0, 1).trigger).toBe('')
})

test('overlap follows only the second accepted shutter and releases even on a held hit', () => {
  const step = faceCutsMotion()
  const tick = (cut = 0) => step(.05, 150, cut, 0, 0, 0, 0).overlap
  expect(tick(1)).toBe(0)
  tick()
  expect(tick(1)).toBe(0) // too soon for a second edit
  for (let i = 0; i < 6; i++) expect(tick()).toBe(0)
  expect(tick(1)).toBe(0)
  expect(tick(1)).toBeGreaterThan(0)
  expect(tick(1)).toBe(1)
  for (let i = 0; i < 8; i++) tick(1)
  expect(tick()).toBe(0)
  tick(1)
  tick()
  expect(tick()).toBe(0)
})

test('tracked portraits need a lock, fade on loss and wait for a fresh accent on return', () => {
  const step = faceCutsMotion()
  const tick = (on: number, drop = 0, want = on === 1) => step(.05, 150, 0, 0, 0, drop, 0, { on, want })
  expect(tick(0, 1).trigger).toBe('')
  expect(tick(.75, 1, true).join).toBe(0)
  expect(tick(1, 1).trigger).toBe('') // the missed drop is not replayed
  tick(1)
  expect(tick(1, 1, false).trigger).toBe('') // waiting to ramp down
  tick(1)
  expect(tick(1, 1).trigger).toBe('drop')
  for (let i = 0; i < 12; i++) tick(1)
  expect(tick(1).join).toBe(1)
  expect(tick(.5).join).toBe(.5)
  expect(tick(0).join).toBe(0)
  expect(tick(1).join).toBe(0)
})
