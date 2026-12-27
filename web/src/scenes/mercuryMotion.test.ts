import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { mercuryMotion } from './mercuryMotion'

const v = { rate: 1, hold: 3, reveal: 0, drop: 0, sub: 0, subBody: 0, bass: 0, kick: 0, snare: 0, hats: 0 }
const music = { now: 0, dt: .05, bass: .7, energy: .62, kick: 0, silent: false }

test('a kick travels outwards, hats detach only one bank and the spectrum pulls independently', () => {
  const move = mercuryMotion()
  const at = (now: number, knobs = {}) => move(now, 120, { ...music, now }, { ...v, ...knobs }, { band2: .8 })
  at(0)
  at(.05, { kick: 1, hats: 1, sub: 1, bass: 1 })
  const hit = at(.1)
  expect(hit.uOpen).toBe(0)
  expect(hit.uSub).toBeGreaterThan(0)
  expect(hit.uBass).toBeGreaterThan(0)
  expect(hit.uPins[7 * 4]).toBeGreaterThan(.45)
  expect(hit.uPins[4]).toBe(0)
  expect(hit.uPins[7 * 4 + 1]).toBeGreaterThan(.5)
  expect(hit.uPins[4 + 1]).toBe(0)
  expect(hit.uPins[4 + 2]).toBeGreaterThan(.2)
  expect(hit.uPins[2]).toBe(0)
  at(.25, { kick: 1, snare: 1 })
  const ring = at(.35)
  expect(ring.uPins[4]).toBeGreaterThan(.45)
  expect(ring.uPins[4 + 2]).toBeGreaterThan(.8)
  expect(ring.uPins[8 + 2]).toBeGreaterThan(.5)
  expect(Array.from(at(6).uPins).filter((_, i) => i % 4 !== 3).every(n => n === 0)).toBe(true)
})

test.each([30, 60])('an existing high drop cannot raise the crest, D holds in silence and owns its return at %i Hz', fps => {
  const move = mercuryMotion()
  let owned = false
  const at = (i: number, drop = 0, action?: ManualDrop['action']) => {
    const manualDrop: ManualDrop = { action, owned, reversible: false, active: false }
    const now = i / fps
    const pose = move(now, 120, { ...music, now, dt: 1 / fps, silent: true, manualDrop }, { ...v, drop })
    owned = manualDrop.active
    return { ...pose, busy: !!manualDrop.busy }
  }
  for (let i = 0; i < fps; i++) expect(at(i, 1).uOpen).toBe(0)
  at(fps)
  at(fps + 1, 1, 'start')
  expect(owned).toBe(true)
  for (let i = fps + 2; i < fps * 8; i++) {
    const pose = at(i, Number(i === 5 * fps))
    if (i > fps * 2) expect(pose.uOpen).toBe(1)
  }
  const held = at(fps * 8, 0, 'release')
  expect(held.uOpen).toBe(1)
  expect(owned).toBe(false)
  expect(at(fps * 8 + 1).busy).toBe(true)
  for (let i = fps * 8 + 2; i < fps * 10; i++) at(i)
  const rest = at(fps * 10)
  expect(rest.busy).toBe(false)
  expect(rest.uOpen).toBe(0)
  expect(rest.uFlow).toBeGreaterThan(held.uFlow)
})
