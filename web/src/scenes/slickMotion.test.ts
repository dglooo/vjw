import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { slickMotion } from './slickMotion'

const music = { now: 0, dt: .05, silent: false, energy: .74, bass: .71, kick: 0 }
const controls = {
  kick: 0, hats: 0, bass: 0, sub: 0, subBody: 0, drop: 0, rate: 1, hold: 3, reveal: 0, drive: 1, smoke: 1,
}

test('the slick rolls before the launch, then kick, bass, sub and hats drive separate parts', () => {
  const move = slickMotion(), free = slickMotion()
  move(0, 120, music, controls)
  free(0, 120, music, controls)
  const idle = free(.05, 120, { ...music, now: .05 }, controls)
  expect(idle.uSpin).toBeGreaterThan(0)
  const driven = move(.05, 120, { ...music, now: .05 }, { ...controls, bass: 1, sub: 1, hats: 1 })
  expect(driven.uSpin).toBeGreaterThan(idle.uSpin)
  expect(driven.uLoad).toBeGreaterThan(idle.uLoad)
  expect(driven.uDust).toBe(1)
  const hit = move(.1, 120, { ...music, now: .1 }, { ...controls, kick: 1 })
  expect(hit.uOpen).toBe(0)
  expect(hit.uLoad).toBeGreaterThan(driven.uLoad + .05)
  expect(hit.uChips).toContain(0)
  move(.15, 120, { ...music, now: .15 }, controls)
  const next = move(.2, 120, { ...music, now: .2 }, { ...controls, kick: 1 })
  expect(next.uChips).toContain(0)
  expect(next.uChips[1]).toBeCloseTo(.1)
})

test('D owns only an admitted launch, can reverse in attack and restart from the closing pose', () => {
  const move = slickMotion()
  let owned = false
  const at = (now: number, action?: ManualDrop['action'], drop = Number(action === 'start')) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const pose = move(now, 120, { ...music, now, manualDrop }, { ...controls, drop })
    owned = manualDrop.active
    return pose.uOpen
  }
  at(0, 'start', 0)
  expect(owned).toBe(false)
  expect(at(.1, 'start')).toBe(0)
  expect(owned).toBe(true)
  const opening = at(.31)
  expect(opening).toBeGreaterThan(.28)
  expect(at(.33, 'release')).toBeCloseTo(opening)
  expect(owned).toBe(false)
  const closing = at(.55)
  expect(closing).toBeLessThan(opening)
  expect(at(.56, 'start')).toBeCloseTo(closing, 2)
  expect(at(.81)).toBeGreaterThan(opening)
  expect(owned).toBe(true)
})

test('an existing high drop on entry or seek cannot latch. Repeated kicks hold until weak beats', () => {
  const move = slickMotion()
  const at = (now: number, drop: number, kick = 0) =>
    move(now, 120, { ...music, now, kick }, { ...controls, drop, kick }).uOpen
  expect(at(0, 1)).toBe(0)
  expect(at(.3, 1)).toBe(0)
  at(.4, 0)
  at(.5, 1)
  for (let i = 1; i <= 100; i++) {
    const open = at(.5 + i / 4, 0, i % 2)
    if (i > 2) expect(open).toBe(1)
  }
  for (let i = 1; i <= 12; i++) at(25.5 + i / 4, 0)
  expect(at(28.6, 0)).toBe(0)
  at(28.8, 1)
  expect(at(29, 0)).toBeGreaterThan(0)
  expect(at(1, 1)).toBe(0)
  expect(at(1.3, 1)).toBe(0)
})

test('pausing a loud source releases the tyre even if the last levels remain high', () => {
  const move = slickMotion()
  const loud = { ...controls, bass: 1, sub: 1, subBody: 1, kick: 1, hats: 1 }
  move(0, 120, music, controls)
  const f = { ...music, now: .05, kick: 1 }
  const on = move(.05, 120, f, { ...loud, drop: 1 })
  let end = on
  for (let i = 2; i <= 46; i++) end = move(i * .05, 120, f, loud)
  expect(end.uOpen).toBe(0)
  expect(end.uDust).toBeLessThan(.001)
  expect(end.uLoad).toBeCloseTo(.038)
  expect(Math.min(...end.uChips)).toBeGreaterThan(1)
})

test.each([30, 60])('throttle squats the sprung body without lifting the tyre at %i Hz', fps => {
  const move = slickMotion()
  let owned = false, spin = 0, released = 0
  const at = (i: number, action?: ManualDrop['action']) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const pose = move(i/fps, 120, { ...music, now: i/fps, dt: 1/fps, manualDrop },
      { ...controls, drop: Number(action === 'start') })
    owned = manualDrop.active
    const speed = ((pose.uSpin - spin + 2*Math.PI) % (2*Math.PI)) * fps
    spin = pose.uSpin
    return { ...pose, speed }
  }
  at(0)
  const idle = at(1)
  expect(idle.uRev).toBe(0)
  expect(idle.uSquat).toBeCloseTo(0)
  at(2, 'start')
  for (let i = 3; i <= fps*3; i++) {
    const pose = at(i, i === fps ? 'release' : undefined)
    expect(pose.uLoad).toBeCloseTo(idle.uLoad)
    if (i === fps) {
      expect(pose.speed).toBeGreaterThan(7*idle.speed)
      expect(pose.uSquat).toBeGreaterThan(.043)
      released = pose.uSquat
    }
    if (i === fps+1) expect(Math.abs(pose.uSquat-released)).toBeLessThan(.012)
    if (i === fps*3) {
      expect(pose.speed).toBeCloseTo(idle.speed)
      expect(pose.uRev).toBe(0)
      expect(pose.uSquat).toBeCloseTo(0)
    }
  }
})
