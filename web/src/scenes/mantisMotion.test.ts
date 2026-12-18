import { expect, test } from 'vitest'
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
