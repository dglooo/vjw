import { expect, test } from 'vitest'
import type { Stroke } from '../scenes/dischargeMotion'
import { dischargeTree, stride } from './dischargeTree'

const strike: Stroke = { seed: 92423, kind: 'drop', bass: .68, hats: .7, bend: 1 }

test('branches are rooted in two disconnected leaders at rest and a single jagged channel on the hit', () => {
  const { data, draw } = dischargeTree()
  for (const kind of ['leader', 'drop'] as const) {
    const { count } = draw({ ...strike, kind })
    const visible = data.subarray(0, count * stride)
    expect(visible.every(Number.isFinite)).toBe(true)
    const ends = new Set<string>()
    const key = (i: number) => `${data[i]}/${data[i+1]}/${data[i+2]}`
    let roots = 0, tips = 0, left = 0, right = 0, top = 0, bottom = 0, near = 0
    for (let i = 0; i < visible.length; i += stride) {
      if (!ends.has(key(i))) {
        roots++
        ends.add(key(i))
      }
      ends.add(key(i + 4))
      if (data[i + 7] < .14) tips++
      if (data[i + 3] < .4) continue
      left = Math.min(left, data[i + 4])
      right = Math.max(right, data[i + 4])
      top = Math.max(top, data[i + 5])
      bottom = Math.min(bottom, data[i + 5])
      near = Math.max(near, data[i + 6])
    }
    expect(roots).toBe(kind === 'leader' ? 2 : 1)
    expect(tips).toBeGreaterThan(0)
    expect(left).toBeLessThan(-.9)
    expect(right).toBeGreaterThan(.9)
    if (kind === 'drop') {
      expect(bottom).toBeLessThan(-.5)
      expect(top).toBeGreaterThan(.5)
      expect(near).toBeGreaterThan(.4)
    }
  }
})

test('a new seed changes the path and redrawing the same strike preserves every point', () => {
  const { data, draw } = dischargeTree()
  const snapshot = (seed: number) => data.slice(0, draw({ ...strike, seed }).count * stride)
  const a = snapshot(48), b = snapshot(49192), again = snapshot(48)
  expect(a[0]).not.toEqual(b[0])
  expect(a.length).toBe(again.length)
  expect(again.every((v, i) => v === a[i])).toBe(true)
})
