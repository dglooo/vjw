import { expect, test } from 'vitest'
import { stroke } from './stroke'

test('a kick displaces the cone first, then the liquid crests during recoil', () => {
  const kick = stroke(new Float32Array([0]), 0, 1)
  const recoil = stroke(new Float32Array([.1]), 0, 1)
  expect(kick.cone).toBeGreaterThan(.05)
  expect(kick.plume).toBe(0)
  expect(recoil.cone).toBeLessThan(0)
  expect(recoil.plume).toBeGreaterThan(.9)
  expect(stroke(new Float32Array([1]), 0, 1)).toEqual({ cone: 0, plume: 0 })
})

test('sub pressure works without a kick and overlapping hits stay within suspension travel', () => {
  const silent = new Float32Array([2])
  expect(stroke(silent, 1, 1).cone).toBeGreaterThan(0)
  expect(stroke(silent, 1, 1).plume).toBeGreaterThan(0)
  const hits = new Float32Array([0, .035, .074, .103])
  expect(stroke(hits, 1, 0)).toEqual({ cone: 0, plume: 0 })
  const full = stroke(hits, 1, 1.5)
  expect(full.cone).toBeLessThanOrEqual(.094)
  expect(full.plume).toBeLessThanOrEqual(1.35)
})
