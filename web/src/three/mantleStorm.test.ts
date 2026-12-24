import { expect, test } from 'vitest'
import { crowns } from '../scenes/atletikaArcs'
import { djType } from '../scenes/atletikaMotion'
import { mantleStorm, stride } from './mantleStorm'

test('the moving print catches eight strikes, the live rim twelve, with no phantom contacts on loss', () => {
  const { data, aim, draw } = mantleStorm()
  const aspect = 16 / 9
  for (const reveal of [0, .46, 1]) {
    const type = djType(reveal, .7, -.28)
    for (const live of [true, false]) {
      const count = draw(1.49, aspect, type, live, true, .4, 1)
      const visible = data.subarray(0, count * stride)
      expect(visible.every(Number.isFinite)).toBe(true)
      expect(visible.length).toBeLessThan(data.length)
      const steel = new Set<number>(), rim = new Set<number>()
      let near = 0, far = 0
      for (let i = 0; i < visible.length; i += stride) {
        const a = data[i + 10], b = data[i + 11]
        if (!live && (a !== -1 || b !== -1)) throw Error('detached rim')
        if (data[i + 8] <= 0) continue
        near = Math.max(near, data[i + 2])
        far = Math.min(far, data[i + 2])
        if (data[i + 9] !== 5) continue
        if (b < 0) {
          expect(data[i + 1]).toBeCloseTo(type.rows[0], 6)
          expect(data[i + 2]).toBe(0)
          steel.add(Math.round((data[i] / (type.widths[0] * aspect) + .5) * 940))
        } else {
          expect([data[i], data[i + 1]]).toEqual([aim[b * 2], aim[b * 2 + 1]])
          rim.add(b)
        }
      }
      expect(steel).toEqual(new Set(crowns))
      expect(rim.size).toBe(live ? 12 : 0)
      expect(near).toBeGreaterThan(.2)
      expect(far).toBeLessThan(-.2)
    }
  }
})

test('turning off crossing removes the cyan side leaders and re-enabling restores the same held tree', () => {
  const { data, draw } = mantleStorm()
  const sample = (crossing: boolean) => data.slice(0, draw(2.2, 1.5, djType(1, 0, 0), true, crossing, 0, 0) * stride)
  const on = sample(true)
  const cyan = (value: number, i: number) => i % stride === 9 && value === 2
  expect(on.some(cyan)).toBe(true)
  expect(sample(false).some(cyan)).toBe(false)
  expect(sample(true).every((v, i) => v === on[i])).toBe(true)
})

test('hot trails accelerate down, travel in depth and survive the next strike', () => {
  const { data, draw } = mantleStorm()
  // The first steel lane follows seven bridges. Track its first spark
  // after the full spray has left the terminal, before the first expiry.
  const launch = (5 - 7 * .618034) * .306
  const head = (age: number) => {
    const count = draw(launch + age, 16 / 9, djType(1, 0, 0), true, true, 0, 0)
    const p = data.subarray(0, count * stride).findIndex((v, i) => i % stride === 9 && v === 4)
    expect(p).toBeGreaterThan(0)
    return data.slice(p - 5, p)
  }
  const a = head(.19), b = head(.195), c = head(.20)
  expect(c[1] - b[1]).toBeGreaterThan(b[1] - a[1])
  expect(c[2]).toBeGreaterThan(a[2])
  expect(c[4]).toBeLessThan(a[4])
  const before = head(.305999), after = head(.306001)
  expect(Math.hypot(...after.slice(0, 3).map((v, i) => v - before[i]))).toBeLessThan(.00001)
})
