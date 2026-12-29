import { expect, test } from 'vitest'
import { Matrix3, Vector3 } from 'three'
import { OBB } from 'three/addons/math/OBB.js'
import { depth, dominoField, height, width } from './dominoField'

const quiet = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }

test('kick and snare advance down opposite hairpins, hats only rock the standing slabs', () => {
  const { roots, lean, update } = dominoField()
  const starts = []
  for (let i = 4; i < roots.length; i += 4) {
    if (Math.hypot(roots[i] - roots[i - 4], roots[i + 1] - roots[i - 3]) > 1) starts.push(i / 4)
  }
  const [snare, kick] = starts
  expect(roots[4 * kick + 2] * roots[4 * snare + 2]).toBeLessThan(0)
  update({ ...quiet, hats: 1 }, .06, 1)
  expect(lean[kick]).toBeGreaterThan(0)
  expect(lean[kick]).toBeLessThan(.04)
  update({ ...quiet, kick: 1 }, .1, 1)
  expect(lean[kick]).toBeGreaterThan(.5)
  expect(lean[kick + 5]).toBeLessThan(.04)
  expect(lean[snare]).toBeLessThan(.04)
  update({ ...quiet, snare: 1 }, .1, 1)
  expect(lean[kick + 5]).toBeGreaterThan(.15)
  expect(lean[snare]).toBeGreaterThan(.5)
})

test('slab bodies stay disjoint around both tight turns through a full cycle', () => {
  const { roots, lean, update } = dominoField()
  // Shrink sharp boxes by 10 microns to allow contact at float32 precision.
  const half = new Vector3(width / 2, height / 2, depth / 2).addScalar(-1e-5)
  const boxes = Array.from(lean, () => new OBB(new Vector3(), half, new Matrix3()))
  const pairs: number[][] = []
  for (let i = 0; i < lean.length; i++) {
    for (let j = 0; j < i; j++) {
      const x = roots[i * 4] - roots[j * 4], z = roots[i * 4 + 1] - roots[j * 4 + 1]
      if (x * x + z * z < 4 * (height ** 2 + width ** 2 / 4 + depth ** 2)) pairs.push([i, j])
    }
  }
  for (let frame = 0; frame < 120; frame++) {
    update({ ...quiet, kick: +(frame % 9 === 0), snare: +(frame % 13 === 0), hats: frame % 2, sub: 1 }, 1 / 20, 1.5)
    expect(lean.every(a => a >= 0 && a < Math.PI / 2)).toBe(true)
    for (const [i, box] of boxes.entries()) {
      const u = roots[i * 4 + 2], v = roots[i * 4 + 3], s = Math.sin(lean[i]), c = Math.cos(lean[i])
      const reach = (height * s - depth * c) / 2
      box.center.set(roots[i * 4] + u * reach, (height * c + depth * s) / 2, roots[i * 4 + 1] + v * reach)
      box.rotation.set(v, s * u, c * u, 0, c, -s, -u, s * v, c * v)
    }
    expect(pairs.find(([i, j]) => boxes[i].intersectsOBB(boxes[j]))).toBeUndefined()
  }
})
