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
