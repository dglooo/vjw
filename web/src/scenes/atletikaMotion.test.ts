import { expect, test } from 'vitest'
import type { MaskStats } from '../camera/smooth'
import { djArcs } from './atletikaArcs'
import { djCrop, djType } from './atletikaMotion'

const dj: MaskStats = { area: .21, cx: .61, cy: .61, box: [.4, .18, .81, 1] }
const wide = 16 / 9

test('DJ crop preserves pixel aspect, follows the crown up and resets on loss or an immediate take', () => {
  const fit = djCrop()
  const [sx, sy, cx, dy] = fit(dj, wide, true, 0, 1)!
  expect(-sx * wide).toBeCloseTo(sy)
  expect(cx).toBeCloseTo(dj.cx)
  expect((dj.box[1] - dy) / sy).toBeCloseTo(.031)
  const height = (dj.box[3] - dj.box[1]) / sy
  expect(height).toBeGreaterThan(.80)
  expect(height).toBeLessThan(.90)
  const zoom = djCrop()(dj, wide, true, 0, 1, 1.35)!
  expect(zoom[1]).toBeLessThan(sy)
  expect((dj.box[1] - zoom[3]) / zoom[1]).toBeCloseTo(.031)
  const rise: MaskStats = { ...dj, cx: .55, box: [.35, .02, .78, .89] }
  const current = fit(rise, wide, false, 1 / 60, 1)!
  expect(current[2]).toBeGreaterThan(rise.cx)
  expect((rise.box[1] - current[3]) / current[1]).toBeGreaterThan(.02)

  const next: MaskStats = { ...dj, cx: .38, box: [.05, .26, .78, .88] }
  const cut = fit(next, 9 / 16, false, 1 / 60, 2)!
  const fresh = djCrop()(next, 9 / 16, false, 0, 2)!
  cut.forEach((v, i) => expect(v).toBeCloseTo(fresh[i]))
  expect(cut[0] * 9 / 16).toBeCloseTo(cut[1])
  expect(fit(next, 0, false, 0, 2)).toBeNull()
  const back = fit(dj, wide, true, 0, 2)!
  back.forEach((v, i) => expect(v).toBeCloseTo([sx, sy, cx, dy][i]))
  for (const area of [0, .007, .85]) expect(fit({ ...dj, area }, wide, false, 0, 2)).toBeNull()
})

test('both lines compress down without clipping or touching during a kick', () => {
  for (const bass of [0, 1]) for (const kick of [-1.48, 0, 1.48]) {
    const rest = djType(0, bass, kick)
    const open = djType(1, bass, kick)
    expect(open.rows[0] - rest.rows[0]).toBeGreaterThan(.26)
    expect(open.rows[1]).toBeLessThan(rest.rows[1])
    expect(open.rows[3]).toBeLessThan(rest.rows[3])
    for (const { rows: [top, silver, red, low], widths } of [rest, open]) {
      expect(top).toBeGreaterThan(.17)
      expect(top + silver).toBeLessThan(red)
      expect(red + low).toBeLessThan(.99)
      expect(Math.min(...widths)).toBeGreaterThan(.90)
      expect(Math.max(...widths)).toBeLessThan(.98)
    }
  }
})

test('the seeded leaders hold their shape, fork from an actual joint and re-strike', () => {
  const draw = djArcs(), type = djType(1, .6, 0)
  const head = draw(.10, wide, type, .4, true).slice(0, 129 * 6)
  const firstFork = 128 * 6
  expect(head.some((v, i) => i < firstFork && i % 6 === 0 && v === head[firstFork] && head[i + 1] === head[firstFork + 1])).toBe(true)
  const same = draw(.125, wide, type, 1, true)
  expect(same.slice(0, head.length)).toEqual(head)
  expect(draw(.33, wide, type, 1, true).slice(0, head.length)).not.toEqual(head)
  expect(draw(.10, wide, type, .4, true).slice(0, head.length)).toEqual(head)
})

test('camera-off still strikes both rows and stays within the shared instance buffer', () => {
  const draw = djArcs()
  for (const reveal of [0, 1]) {
    const type = djType(reveal, 1, .92)
    const [top, , red] = type.rows
    const data = draw(1.2, wide, type, 1, false)
    expect(data.byteLength).toBeLessThan(data.buffer.byteLength)
    expect(data.every(Number.isFinite)).toBe(true)
    const hit = (line: number) => data.some((y, i) =>
      i % 6 === 3 && y >= line && data[i - 2] < line && data[i + 1] > .15 && data[i + 2] < 2)
    expect(hit(top)).toBe(true)
    expect(hit(red)).toBe(true)
  }
})
