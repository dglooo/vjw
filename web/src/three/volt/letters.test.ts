import { expect, test } from 'vitest'
import { away, bridge, DEEP, field, FIELD, GLYPHS, HALF, rows, SIZE, spot, stand } from './letters'

test('the word is the artist\'s own: eight letters above, five below, side by side', () => {
  expect(GLYPHS.map(g => g.row).join('')).toBe('0000000011111')
  for (let i = 1; i < 8; i++) expect(GLYPHS[i].box[0]).toBeGreaterThan(GLYPHS[i - 1].box[0])
  expect(GLYPHS.map(g => g.rings.length)).toEqual([2, 1, 1, 1, 1, 1, 1, 2, 1, 3, 1, 1, 2]) // the counters of А and В are open
})
test('a stroke is inside, a counter and the air are outside', () => {
  const a = GLYPHS[0], x = (v: number) => v - HALF, y = (v: number) => 224 - v
  expect(away(a, x(30), y(200))).toBeLessThan(-5)
  expect(away(a, x(77), y(110))).toBeGreaterThan(1)
  const f = field()
  expect(f).toHaveLength(FIELD[0] * FIELD[1])
  expect(f.every(Number.isFinite)).toBe(true)
})
test('the gate opens in the middle and nothing is torn off its row', () => {
  const still = new Float32Array(4 * 13), edge = (open: number, letter: number) => stand(letter, letter < 4 ? GLYPHS[letter].box[2] : GLYPHS[letter].box[0], 100, 0, rows(open, false), still)
  expect(edge(0, 4)[0] - edge(0, 3)[0]).toBeLessThan(.06)
  expect(edge(1, 4)[0] - edge(1, 3)[0]).toBeGreaterThan(1)
  const p = stand(9, 0, 0, DEEP / 2, rows(1, false), still)
  expect(p[1]).toBeCloseTo(.02)
  expect(stand(2, 0, GLYPHS[2].box[3], 0, rows(0, false), new Float32Array(52).fill(.1))[1]).toBeCloseTo(1.03 + 224 * SIZE + .1)
})
test('contacts lie on the outline, and an arc crosses the narrowest air', () => {
  expect(Math.abs(away(GLYPHS[6], ...spot(6, .5, 1).at))).toBeLessThan(.01)
  const [p, q] = bridge(3, 4, 120)
  expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeLessThan(60)
})
