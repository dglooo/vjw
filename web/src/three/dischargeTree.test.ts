import { expect, test } from 'vitest'
import { dischargeTree, stride } from './dischargeTree'

test('both leaders and the strike share a weld, with live forks reaching all four edges and the lens', () => {
  const { tree, leaders, storm } = dischargeTree()
  expect(tree.every(Number.isFinite)).toBe(true)
  const roots = new Set<string>(), starts: number[] = []
  let twigs = 0, bolts = 0, left = 0, right = 0, top = 0, bottom = 0, near = 0
  for (let i = 0; i < tree.length; i += stride) {
    const side = Math.sign(tree[i + 3])
    const key = (p: number) => `${side}/${tree[p]}/${tree[p + 1]}/${tree[p + 2]}`
    const strike = i >= leaders * stride && i < storm * stride
    if (!tree[i] && !tree[i + 1] && !tree[i + 2]) {
      if (strike) bolts++
      else starts.push(side)
    } else if (!roots.has(key(i))) throw Error('detached segment')
    if (strike && Math.abs(tree[i + 3]) > .7) {
      left = Math.min(left, tree[i + 4])
      right = Math.max(right, tree[i + 4])
      top = Math.max(top, tree[i + 5])
      bottom = Math.min(bottom, tree[i + 5])
      near = Math.max(near, tree[i + 6])
    }
    if (tree[i + 11]) {
      if (!roots.has(key(i + 8))) throw Error('detached hinge')
      if (strike) twigs++
    }
    roots.add(key(i + 4))
  }
  expect(starts).toEqual([-1, 1])
  expect(bolts).toBeGreaterThanOrEqual(4)
  expect(left).toBeLessThan(-.9)
  expect(right).toBeGreaterThan(.9)
  expect(bottom).toBeLessThan(-.5)
  expect(top).toBeGreaterThan(.5)
  expect(near).toBeGreaterThan(.5)
  expect(twigs).toBeGreaterThan(0)
})
