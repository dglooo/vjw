import { expect, test } from 'vitest'
import { facetCrop } from './facetsMotion'

test('ФАСЕТЫ follows the eye axis smoothly and releases invalid tracking back to the manual crop', () => {
  const frame = facetCrop()
  const manual = [.5, .4, .18, 0], eyes = [.61, .3, .12, -.025]
  expect(frame(2, .016, manual)).toEqual(manual)
  const tracked = [...frame(2, .06, manual, eyes)]
  expect(tracked[0]).toBeGreaterThan(.5)
  expect(tracked[0]).toBeLessThan(.61)
  expect(tracked[3]).toBeLessThan(0)
  const released = frame(2, .06, manual, [NaN, .25, .1, 0])
  expect(released[0]).toBeLessThan(tracked[0])
  expect(released[0]).toBeGreaterThan(.5)
  expect(frame(3, 0, manual, [.6, .3, 0, 0])).toEqual(manual)
  expect(frame(4, 0, manual, eyes)).toEqual(eyes)
})
