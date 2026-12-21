import { expect, test } from 'vitest'
import { circuitTree } from './shortCircuitMotion'

test('independent leaders leave a dark gap at rest, and one continuous path reaches both terminals on impact', () => {
  const tree = circuitTree()
  const rest = tree(.3, .304, 0, 0, 0, 0, 1, false)
  const x = Array.from(rest).filter((_, i) => i % 5 === 0 || i % 5 === 2)
  expect(Math.min(...x.map(Math.abs))).toBeGreaterThan(.03)
  expect(Math.min(...x)).toBeLessThan(-.304)
  expect(Math.max(...x)).toBeGreaterThan(.304)

  const bridge = tree(.3, .595, 1, 37, .86, .8, 1, true)
  const middle = 128 * 5
  expect(bridge[0]).toBeLessThan(-.595)
  expect(bridge[middle]).toBeGreaterThan(.595)
  for (const offset of [0, middle]) {
    for (let i = offset; i < offset + middle - 5; i += 5) {
      expect(bridge[i + 2]).toBe(bridge[i + 5])
      expect(bridge[i + 3]).toBe(bridge[i + 6])
    }
  }
  expect(bridge[middle - 3]).toBe(bridge[2 * middle - 3])
  expect(bridge[middle - 2]).toBe(bridge[2 * middle - 2])
})

test('only the extra forks depend on a performer, while a snare changes the leader and a kick displaces its apex', () => {
  const tree = circuitTree()
  const main = (phase: number, recoil: number, live: boolean) => tree(1, .595, 1, phase, recoil, .5, 1, live).slice()
  const empty = main(0, 0, false)
  const dj = main(0, 0, true)
  expect(dj.length).toBeGreaterThan(empty.length)
  expect(dj.slice(0, empty.length)).toEqual(empty)
  const apex = 128 * 5 - 2
  expect(main(0, 1, true)[apex] - dj[apex]).toBeCloseTo(.068)
  expect(main(37, 0, true)[apex]).not.toBe(dj[apex])
  const all = tree(3, .46, .5, 255, -.7, 1, 1.5, true)
  expect(all.byteLength).toBeLessThan(all.buffer.byteLength)
  expect(all.every(Number.isFinite)).toBe(true)
})
