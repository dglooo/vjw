import { expect, test } from 'vitest'
import { flight } from './flight'

test('First Light flies through a grid correction and a drop without rewinding into the last arch', () => {
  const step = flight()
  const frame = (at: number, drop = 0) => step(1 / 58, 174, at, drop, 0, .58)
  frame(3)
  expect(frame(3.06).beat).toBeCloseTo(.11)
  expect(frame(1, 1)).toMatchObject({ age: 0, fold: .58 })
  frame(1.05)
  expect(frame(1.1, 1).age).toBeCloseTo(.1)
  expect(frame(1.15, 1).beat).toBeCloseTo(.31)
})

test('First Light also climbs every six bars without a detector or grid', () => {
  const step = flight()
  const frame = () => step(1 / 58, 0, 0, 0, 0, 0)
  for (let i = 0; i < 240; i++) frame()
  const lift = frame()
  expect(lift.age).toBeCloseTo(.05)
  expect(lift.fold).toBeGreaterThan(.99)
  for (let i = 0; i < 479; i++) frame()
  expect(frame().age).toBeCloseTo(lift.age)
})

test('O7 scheduled flight remains independent, an admitted soar is busy until touchdown', () => {
  const step = flight()
  const hand = { action: undefined, owned: false, active: false, busy: false, reversible: false }
  const at = (seconds: number, drop = 0) => {
    hand.busy = false
    return step(seconds, 120, 0, drop, 0, 0, hand)
  }
  expect(at(6).age).toBe(0)
  expect(hand.busy).toBe(false)
  expect(at(6, 1).age).toBe(0)
  expect(at(5.95).age).toBeCloseTo(11.9)
  expect(hand).toMatchObject({ active: false, busy: true })
  expect(at(.05).age).toBe(12)
  expect(hand.busy).toBe(false)
})

function pilot(landing: number) {
  const step = flight(landing)
  let owned = false
  return (action?: 'start' | 'release', drop = +(action === 'start'), dt = .05, reset = false) => {
    const hand = { action, owned, reset, active: false, busy: false, reversible: false }
    const pose = step(dt, 120, 0, drop, .4, 0, hand)
    owned = hand.active
    return { ...pose, ...hand }
  }
}

test.each([12, 15])('O7 manual flight holds the crest across six bars, then lands at beat %i', landing => {
  const draw = pilot(landing)
  expect(draw('start')).toMatchObject({ active: true, reversible: true, busy: true, age: 0 })
  for (let i = 0; i < 600; i++) draw(undefined, +(i % 51 === 0))
  const a = draw(), b = draw()
  expect(a).toMatchObject({ active: true, busy: true, age: 5.5 })
  expect(b.beat).not.toBe(a.beat)
  expect(b.wind).not.toBe(a.wind)
  expect(b.stroke).toBeGreaterThan(a.stroke)
  expect(draw('release', 1)).toMatchObject({ active: false, busy: true, age: a.age })
  for (let i = 0; i < 30; i++) draw()
  const down = draw()
  expect(down.age).toBeGreaterThan(a.age)
  expect(draw('start')).toMatchObject({ age: down.age, active: true, busy: true })
  const up = draw()
  expect(up.age).toBeLessThan(down.age)
  expect(up.age + up.stroke).toBeGreaterThan(down.age + down.stroke)
  for (let i = 0; i < 50; i++) draw()
  draw('release')
  for (let i = 0; i < (landing - 5.5) * 10 - 1; i++) draw()
  expect(draw(undefined, 1, .01).busy).toBe(true)
  const rest = draw(undefined, 1)
  expect(rest.age).toBeCloseTo(landing, 1)
  expect(rest.busy).toBe(false)
  expect(draw(undefined, 1).age).toBeGreaterThan(landing)
})

test('O7 early D adopts a routine climb without a cut, reverses a partial rise and resets', () => {
  const draw = pilot(12)
  draw(undefined, 0, 6)
  const rising = draw(undefined, 0, 1)
  expect(draw('start')).toMatchObject({ age: rising.age, active: true })
  const up = draw()
  expect(draw('release').age).toBe(up.age)
  expect(draw().age).toBeLessThan(up.age)
  for (let i = 0; i < 19; i++) draw()
  const low = draw()
  expect(low.busy).toBe(false)
  expect(low.age).toBeCloseTo(24, 1)
  expect(draw().age).toBeGreaterThan(23)
  draw('start')
  expect(draw(undefined, 0, .05, true)).toMatchObject({ busy: false, active: false })
})

test('O7 an automatic orca stays independent through the camera return', () => {
  const draw = pilot(15)
  draw(undefined, 1)
  expect(draw(undefined, 0, 6.5).busy).toBe(true)
  expect(draw('start')).toMatchObject({ active: false, busy: true, age: 13.1 })
  expect(draw(undefined, 0, 1).busy).toBe(false)
})
