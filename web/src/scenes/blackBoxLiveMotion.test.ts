import { expect, test } from 'vitest'
import { liveShell } from './blackBoxLiveMotion'

test('44 machined pieces tile a hollow cube without overlaps and the separate core fits inside', () => {
  const { count, uRest, uExtent } = liveShell()
  expect(count).toBe(45)
  let volume = 0
  for (let i = 0; i < count; i++) {
    const start = 4*i, half = uExtent.subarray(start, start+3)
    if (i < count - 1) volume += 8*half[0]*half[1]*half[2]
    for (let axis = 0; axis < 3; axis++) expect(Math.abs(uRest[start+axis])+half[axis]).toBeLessThanOrEqual(1.000001)
    for (let j = 0; j < i; j++) {
      const separate = half.some((r, k) => Math.abs(uRest[start+k]-uRest[4*j+k]) >= r+uExtent[4*j+k]-1e-6)
      expect(separate, 'parts ' + i + ' and ' + j).toBe(true)
    }
  }
  expect(volume).toBeCloseTo(8 - 1.5**3, 5)
})
