import { expect, test } from 'vitest'
import { deadSignalMotion } from './deadSignalMotion'

test('a quiet build pushes in and fractures the pane, then a bass return commits one complete shot', () => {
  const step = deadSignalMotion()
  const play = (build = 0, bass = .9, drop = 0) => step(.05, 150, build, drop, build ? .15 : .6, bass, 1, 0)
  expect(play()).toMatchObject({ trigger: false, reveal: 0, push: 0, strain: 0 })
  for (let i = 0; i < 40; i++) play(.54, .1)
  const hit = play()
  expect(hit.trigger).toBe(true)
  expect(hit.strain).toBeGreaterThan(.9)
  expect(hit.push).toBeGreaterThan(.9)
  const frames = Array.from({ length: 160 }, (_, i) => play(0, .9, i < 6 ? 1 : 0))
  expect(frames.some(f => f.trigger)).toBe(false)
  expect(frames[7].flight).toBeGreaterThan(0)
  expect(frames[42]).toMatchObject({ reveal: 1, glass: 0 })
  expect(frames[159]).toMatchObject({ reveal: 0, glass: 1, flight: 0 })
  expect(frames[159].strain).toBeLessThan(.01)
  expect(play(0, .9, 1).trigger).toBe(true)
})

test('kick and bass alone never break the glass, and a held drop cannot restart after recovery', () => {
  const step = deadSignalMotion()
  const tick = (drop: number) => step(.05, 0, 0, drop, .6, 1, 1, .4)
  for (let i = 0; i < 200; i++) expect(tick(0).trigger).toBe(false)
  expect(tick(1).trigger).toBe(true)
  for (let i = 0; i < 200; i++) expect(tick(1).trigger).toBe(false)
  expect(tick(1)).toMatchObject({ reveal: 0, glass: 1 })
})
