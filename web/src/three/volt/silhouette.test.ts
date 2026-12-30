import { expect, test } from 'vitest'
import { silhouette } from './silhouette'

test('every row gives the widest stretch, an island beside it does not count, an empty row is 0, 0', () => {
  const rows = ['........', '.##.....', '#..####.', '########'], out = new Float32Array(8)
  silhouette({ w: 8, h: 4, data: Uint8Array.from(rows.join(''), c => c === '#' ? 255 : 90) }, out)
  expect([...out]).toEqual([0, 0, 1 / 8, 3 / 8, 3 / 8, 7 / 8, 0, 1])
})
