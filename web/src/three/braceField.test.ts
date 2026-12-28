import { Vector3 } from 'three'
import { expect, test } from 'vitest'
import { braceField } from './braceField'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }

test('pins stay on the same rigid struts through a kick and twist as more strings engage', () => {
  const { start, end, matrices, update } = braceField()
  const local = (pin: Float32Array, beam: number) =>
    new Vector3().fromArray(pin).applyMatrix4(matrices[beam].clone().invert())
  const active = () => end.filter((w, i) => i % 4 === 3 && w > 0).length
  update(rest, 0, 1)
  const a = local(start, 4), b = local(end, 5), sparse = active(), before = start.slice()
  expect(sparse).toBeGreaterThan(0)
  for (let i = 0; i < 12; i++) update({ ...rest, kick: 1, sub: 1, density: .8 }, 1 / 60, 1.5)
  expect(active()).toBeGreaterThan(sparse * 2)
  expect(Math.abs(start[0] - before[0])).toBeGreaterThan(2)
  expect(local(start, 4).distanceTo(a)).toBeLessThan(.00001)
  expect(local(end, 5).distanceTo(b)).toBeLessThan(.00001)
})

test('snare edges pluck separate fans, hats ripple independently and seeking clears both', () => {
  const { plucks, ripple, start, update } = braceField()
  update(rest, 0, 1)
  const before = start.slice()
  update({ ...rest, snare: 1 }, .02, 1)
  update({ ...rest, snare: 1, hats: 1 }, .02, 1)
  expect([plucks[1], plucks[3], ripple[1]]).toEqual([1, 0, 1])
  update(rest, .1, 1)
  update({ ...rest, snare: .75 }, .02, 1)
  expect(plucks[3]).toBe(.75)
  update({ ...rest, reset: true }, .02, 1)
  expect(start).toEqual(before)
  expect([...plucks, ...ripple].every(x => x === 0)).toBe(true)
})
