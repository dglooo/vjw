import { expect, test } from 'vitest'
import { junctionMotion } from './junctionMotion'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, mid: 0, reese: 0, density: 0, reset: false }

test.each([30, 60])('overlapping trains clear the fork before it closes at %i Hz', fps => {
  const move = junctionMotion()
  const draw = (hit = 0) => move({ ...rest, kick: hit, snare: hit }, 1 / fps, 1, 1)
  draw(1)
  for (let i = 0; i < fps / 3; i++) draw()
  const next = draw(1)
  expect(next.uKicks[0]).toBe(0)
  expect(next.uKicks[1]).toBeGreaterThan(.3)
  expect(draw(1).uSnares[0]).toBeGreaterThan(0)
  for (let i = 0; i < fps / 2; i++) expect(draw().uFork).toBeGreaterThan(.95)
  for (let i = 0; i < fps; i++) draw()
  expect(draw().uFork).toBeLessThan(.01)

  draw(1)
  const seek = move({ ...rest, reset: true }, 1 / fps, 1, 1)
  expect(seek.uFork).toBe(0)
  expect(Math.min(...seek.uSnares, ...seek.uKicks)).toBeGreaterThan(1)
})
