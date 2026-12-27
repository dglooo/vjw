import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { phaseShiftMotion } from './phaseShiftMotion'

const v = { rate: 1, reveal: 0, hold: 3, drop: 0, kick: 0, bass: 0, sub: 0, subBody: 0, hats: 0, snare: 0, mid: 0, reese: 0 }
const frame = { dt: .05, silent: false, energy: .72, bass: .65, kick: 0 }

test('sub curls the lip independently of red speed and a single spectral neighbourhood relaxes in silence', () => {
  const red = phaseShiftMotion(), blue = phaseShiftMotion()
  red(0, 120, { ...frame, now: 0 }, v)
  blue(0, 120, { ...frame, now: 0 }, v)
  const low = blue(.05, 120, { ...frame, now: .05 }, { ...v, subBody: 1, sub: 1 })
  const high = red(.05, 120, { ...frame, now: .05 }, { ...v, mid: 1, reese: 1 }, { band17: .87 })
  expect(low.uPressure).toBeGreaterThan(high.uPressure)
  expect(high.uRed).toBeGreaterThan(low.uRed)
  const crest = high.uBands[17]
  expect(crest).toBeGreaterThan(.5)
  expect(high.uBands[16]).toBe(0)
  const coast = red(.1, 120, { ...frame, now: .1, silent: true }, v, { band17: .87 })
  expect(coast.uBands[17]).toBeLessThan(crest)
  expect(coast.uBands[17]).toBeGreaterThan(0)
  expect(coast.uRed).toBeGreaterThan(high.uRed)
  const seek = red(.15, 120, { ...frame, now: 4 }, v)
  expect(seek.uBands[17]).toBe(0)
})

test('the moving knot ignores a hot entry and a blocked press, holds in silence and owns its visible return', () => {
  const shift = phaseShiftMotion()
  let owned = false
  const at = (now: number, drop = 0, action?: ManualDrop['action']) => {
    const manualDrop: ManualDrop = { action, owned, reversible: false, active: false }
    const pose = shift(now, 120, { ...frame, now, silent: true, manualDrop }, { ...v, drop })
    owned = manualDrop.active
    return { ...pose, busy: !!manualDrop.busy }
  }
  at(0, 1)
  expect(at(.3, 1).uOpen).toBe(0)
  at(.4, 0, 'start')
  expect(owned).toBe(false)
  at(.45, 1, 'start')
  const opening = at(.7)
  for (let i = 1; i <= 110; i++) at(.7 + i*.05)
  const held = at(6.25)
  expect(owned).toBe(true)
  expect(held.uOpen).toBe(1)
  expect(held.uRed).toBeGreaterThan(opening.uRed)
  expect(held.uFlow).toBeGreaterThan(opening.uFlow)
  expect(at(6.3, 0, 'release').uOpen).toBe(1)
  expect(owned).toBe(false)
  expect(at(6.7).busy).toBe(true)
  at(7.1)
  at(7.5)
  expect(at(7.6)).toMatchObject({ uOpen: 0, busy: false })
})
