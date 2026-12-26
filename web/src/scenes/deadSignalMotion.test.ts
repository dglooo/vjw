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

test('O7 D holds the open pane through silence and bass returns, closes from here and can reopen', () => {
  const step = deadSignalMotion()
  let owned = false
  const tick = (action?: 'start' | 'release', build = 0, bass = 0, reset = false) => {
    const hand = { action, owned, reset, active: false, busy: false, reversible: false }
    const shot = step(.05, 150, build, +(action === 'start'), 0, bass, 0, 0, .05, hand)
    owned = hand.active
    return { ...shot, ...hand }
  }
  expect(tick('start')).toMatchObject({ trigger: true, busy: true, active: true, reversible: true })
  for (let i = 0; i < 200; i++) tick()
  const held = tick(undefined, .8)
  expect(held).toMatchObject({ reveal: 1, glass: 0, flight: 0, active: true })
  expect(tick(undefined, 0, 1)).toMatchObject({ trigger: false, active: true, reveal: 1 })
  expect(tick().time).toBeGreaterThan(held.time)
  expect(tick('release')).toMatchObject({ active: false, busy: true })
  for (let i = 0; i < 24; i++) tick()
  const current = tick().reveal
  expect(current).toBeGreaterThan(0)
  expect(current).toBeLessThan(1)
  expect(tick('start').reveal).toBeCloseTo(current, 1)
  expect(tick()).toMatchObject({ active: true, busy: true })
  tick('release')
  for (let i = 0; i < 60; i++) tick()
  expect(tick()).toMatchObject({ reveal: 0, glass: 1, active: false, busy: false })
  tick('start')
  for (let i = 0; i < 5; i++) tick()
  const early = tick()
  expect(tick('release').flight).toBe(early.flight)
  expect(tick().reveal).toBeLessThan(early.reveal)
  expect(tick(undefined, 0, 0, true)).toMatchObject({ reveal: 0, active: false, busy: false })
})

test('O7 the natural bass shot owns through the last closing sample, independently of FX speed', () => {
  const step = deadSignalMotion()
  const tick = (build = 0, bass = 0) => {
    const hand = { action: undefined, owned: false, active: false, busy: false, reversible: false }
    const shot = step(.05, 150, build, 0, .1, bass, 0, 0, .025, hand)
    return { ...shot, ...hand }
  }
  tick(.8)
  expect(tick(0, 1)).toMatchObject({ trigger: true, busy: true, active: false })
  for (let i = 1; i < 128; i++) expect(tick().busy).toBe(true)
  expect(tick()).toMatchObject({ reveal: 0, glass: 1, busy: false })
})
