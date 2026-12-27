import { expect, test } from 'vitest'
import { dischargeTree, stride } from './dischargeTree'

test('both leaders start at the weld and every growing twig is rooted on its own leader', () => {
  const tree = dischargeTree()
  expect(tree.every(Number.isFinite)).toBe(true)
  const roots = new Set<string>(), starts: number[] = []
  let twigs = 0
  for (let i = 0; i < tree.length; i += stride) {
    const side = Math.sign(tree[i + 3])
    const key = (p: number) => `${side}/${tree[p]}/${tree[p + 1]}/${tree[p + 2]}`
    if (!tree[i] && !tree[i + 1] && !tree[i + 2]) starts.push(side)
    else if (!roots.has(key(i))) throw Error('detached segment')
    if (tree[i + 11]) {
      if (!roots.has(key(i + 8))) throw Error('detached hinge')
      twigs++
    }
    roots.add(key(i + 4))
  }
  expect(starts).toEqual([-1, 1])
  expect(twigs).toBeGreaterThan(0)
})
