import { expect, test } from 'vitest'
import { goldNodesModes } from './goldNodesModes'

test.each([30, 60])('the resonant node follows a changing note above a flat spectrum at %i Hz', hz => {
  const sample = goldNodesModes()
  const spectrum = Object.fromEntries(Array.from({ length: 32 }, (_, i) => ['band' + i, .46]))
  const levels = sample(spectrum, 1 / hz, false)
  expect(Math.max(...levels)).toBeCloseTo(0)
  spectrum.band7 = .88
  for (let i = 0; i < hz / 10; i++) sample(spectrum, 1 / hz, false)
  expect(levels[7]).toBeCloseTo(.889, 2)
  spectrum.band7 = .46
  spectrum.band26 = .88
  for (let i = 0; i < hz / 10; i++) sample(spectrum, 1 / hz, false)
  expect(levels[7]).toBeCloseTo(.488, 2)
  expect(levels[26]).toBeCloseTo(.889, 2)
  for (let i = 0; i < hz; i++) sample(spectrum, 1 / hz, true)
  expect(Math.max(...levels)).toBeLessThan(.003)
})
