import { expect, test } from 'vitest'
import { irisPortrait } from './irisCoreMotion'
import type { MaskStats } from '../camera/smooth'

test('a mirrored DJ keeps their proportions and centre, with no stale crop after reacquisition', () => {
  const step = irisPortrait()
  const mask: MaskStats = { cx: .3, cy: .6, area: .2, box: [.1, .2, .6, .86] }
  const [x, y, cx, cy] = step(mask, 2, true, 0)!
  expect(x).toBeCloseTo(-.5)
  expect(cx).toBeCloseTo(.3)
  expect(cy + .085 * y).toBeCloseTo(.2)
  expect(cy - .575 * y).toBeCloseTo(.86)
  mask.cx = .8
  expect(step(mask, 2, true, .02)![2]).toBeLessThan(.4)
  expect(step({ ...mask, area: 0 }, 2, true, .02)).toBeNull()
  expect(step(mask, 2, false, .02)![2]).toBeCloseTo(.8)
})
