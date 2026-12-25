import { expect, test } from 'vitest'
import { ridgeWood } from './ridgeWood'

test.each([true,false])('all nine slopes carry instanced spruces at true depth, tile=%s', tile => {
  const { trees, ground, close } = ridgeWood(tile)
  const distances = new Set<number>()
  for (const tree of trees) {
    const roots = tree.attributes.aRoot
    expect(roots.count).toBe(tree.instanceCount)
    expect(tree.attributes.aCrown.count).toBe(roots.count)
    for (let i = 0; i < roots.count; i++) {
      const z = -roots.getZ(i)
      if (Math.abs(roots.getX(i)) < z*.66) distances.add(Math.round(Math.log(z)*4))
    }
  }
  expect(distances.size).toBeGreaterThanOrEqual(9)
  for (const mesh of [ground,...trees,close]) {
    const n = mesh.attributes.position.count
    expect(mesh.attributes.aLight.count).toBe(n)
    expect(mesh.attributes.position.array.every(Number.isFinite)).toBe(true)
    expect(mesh.index.array.every((i: number) => i<n)).toBe(true)
    mesh.dispose()
  }
})
