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

test('a teaser above the track mean leaves the next quiet build and drop intact', () => {
  const step = deadSignalMotion()
  const tick = (build: number, bass: number, energy: number, drop = 0) => step(.05, 174, build, drop, energy, bass, 0, 0)
  // Bound values from Bunker, rounded. The first return is still in a loud section.
  for (let i = 0; i < 30; i++) tick(.315, .116, .597)
  expect(tick(.317, .867, .578).trigger).toBe(false) // 38.66 s
  for (let i = 0; i < 80; i++) tick(0, .69, .56)
  for (let i = 0; i < 16; i++) tick(.045, .066, .456)
  for (let i = 0; i < 13; i++) tick(.17, .78, .426)
  expect(tick(.289, .847, .419).trigger).toBe(true) // 44.17 s
  for (let i = 0; i < 6; i++) tick(.315, 1, .419)
  expect(tick(.294, .929, .424, .585).trigger).toBe(false) // 44.50 s confirms the same shot
})

test('a new confirmed drop can launch as soon as the pane has returned', () => {
  const step = deadSignalMotion()
  const tick = (drop = 0) => step(.05, 150, 0, drop, .6, .6, 0, 0)
  expect(tick(1).trigger).toBe(true)
  for (let i = 0; i < 128; i++) tick()
  expect(tick()).toMatchObject({ reveal: 0, glass: 1 })
  expect(tick(1).trigger).toBe(true)
})

test('LC-T2 slow glass returns before the next launch. Faster FX cannot admit a drop early', () => {
  const slow = deadSignalMotion(), fast = deadSignalMotion()
  for (let i = 0; i <= 257; i++) {
    const drop = +(i % 128 === 0)
    const a = slow(.00625, 150, 0, drop, .6, .6, 0, 0, .025)
    const b = fast(.05, 150, 0, drop, .6, .6, 0, 0, .025)
    expect(a.trigger).toBe(i % 256 === 0)
    expect(b.trigger).toBe(a.trigger)
    if (i === 128) expect(a.reveal).toBeGreaterThan(b.reveal)
    if (i === 255) expect(a.glass).toBeGreaterThan(.95)
  }
})
