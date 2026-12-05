import { expect, test, vi } from 'vitest'
import { bloomLevels, DOWN13, TENT } from './bloom'

vi.mock('./engine', () => ({})) // takes the page's canvas + WebGL at import; the kernels' constants need none of it

const sum = (k: number[][]) => k.reduce((s, [, , w]) => s + w, 0)

test('T-BL1 kernels: the 13 down weights and the 9 tent weights each sum to 1', () => {
  expect(DOWN13).toHaveLength(13)
  expect(TENT).toHaveLength(9)
  expect(sum(DOWN13)).toBe(1)
  expect(sum(TENT)).toBe(1)
  expect(DOWN13.map(([, , w]) => w).sort((a, b) => a - b)).toEqual([...Array(4).fill(1 / 32), ...Array(4).fill(1 / 16), ...Array(5).fill(1 / 8)]) // Jimenez's kernel: corners, edges, centre + diagonals
})

test('T-BL2 level sizes: halved from ½ per level, at least 1 × 1', () => {
  expect(bloomLevels(1920, 1080)).toEqual([[960, 540], [480, 270], [240, 135], [120, 67]])
  expect(bloomLevels(3, 3)).toEqual([[1, 1], [1, 1], [1, 1], [1, 1]])
})
