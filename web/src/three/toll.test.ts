import { Group } from 'three'
import { expect, test, vi } from 'vitest'
import { defaults } from '../doc'
import { BUILTIN } from '../scenes/builtin'
import { toll } from '../scenes/toll'
import { rock } from './toll'

vi.mock('../gl/engine', () => ({}))

test('НАБАТ uses the gated drop and the same live score as the editor generator', () => {
  const gen = BUILTIN.find(d => d.id === 'builtin:toll')!.layers[0].gen
  expect(gen.ref).toBe(toll.id)
  expect(gen.bind).toEqual(toll.bind)
  expect(toll.flash).toEqual(['drop'])
  expect(defaults(toll)).toMatchObject({ hold: 3, reveal: 0, swing: 1, tide: 1 })
})

test('the mouth clears the flood even at maximum swing with a kick mid-arc', () => {
  const yoke = new Group()
  const uStrokes = new Float32Array(4).fill(2)
  let low = Infinity, travel = 0
  for (const uPressure of [0, .5, 1]) for (const uOpen of [0, .5, 1]) {
    for (const age of [.07, .23, 2]) for (const uFlow of [-1.08, 1.08]) {
      uStrokes[2] = age
      for (let i = 0; i < 96; ++i) {
        rock(yoke, { uPressure, uOpen, uStrokes, uFlow, uClock: i/32, uWave: 0, uWake: 0, uFlutter: 0 }, 1.5)
        yoke.updateMatrix()
        // Project the entire mouth circle onto world Y. Allow for the displaced casting.
        const m = yoke.matrix.elements
        const centre = m[13] - 2.18*m[5]
        low = Math.min(low, centre - 1.65*Math.hypot(m[1],m[9]))
        travel = Math.max(travel, Math.abs(m[4])*2.18)
      }
    }
  }
  expect(low).toBeGreaterThan(.05)
  expect(travel).toBeGreaterThan(.3)
})
