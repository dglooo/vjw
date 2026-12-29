import { expect, test } from 'vitest'
import { kickFronts } from './course'

test('each kick sends one crest downstream, overlapping kicks survive, and a seek clears the channel', () => {
  const { positions, advance } = kickFronts()
  const active = () => positions.filter(x => x > 0)
  advance(1, 0, false)
  const start = positions[0]
  advance(.8, .04, false)
  expect(active()).toHaveLength(1)
  expect(positions[0]).toBeLessThan(start)
  advance(0, .1, false)
  advance(1, .05, false)
  expect(active()).toHaveLength(2)
  expect(positions[0]).toBeLessThan(positions[1])
  advance(0, 0, true)
  expect(active()).toHaveLength(0)
})
