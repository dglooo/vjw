import { expect, test } from 'vitest'
import { pistonField, type Pose } from './pistonField'

const still: Pose = {
  uClock: 0, uWave: 0, uOpen: 0, uWake: 0, uFlow: 0, uPressure: 0, uFlutter: 0, uStrokes: new Float32Array(4).fill(2),
}

test('the counterwave passes through the main crest and leaves only the moving field on release', () => {
  const { cells, update } = pistonField()
  const line = (uOpen: number, uWave: number) => {
    update({ ...still, uOpen, uWave }, 1, 0)
    const row: number[] = []
    for (let i = 0; i < cells.length; i += 4) {
      if (cells[i + 2] === 0 && Math.abs(cells[i]) <= 2) row.push(cells[i + 1])
    }
    return row // +X to -X
  }
  const rest = line(0, 0)
  expect(rest[2]).toBeGreaterThan(rest[0])
  expect(line(1, 0)[0]).toBeGreaterThan(rest[0] + 1)
  expect(line(1, .39)[2]).toBeGreaterThan(rest[2] + 1)
  expect(line(1, .72)[4]).toBeGreaterThan(rest[4] + 1)
  expect(line(0, .72)).toEqual(rest)
})

test('when the grid recycles a column its neighbours retain their material and elevation', () => {
  const { cells, gaps, update } = pistonField()
  const middle = (distance: number) => {
    update({ ...still, uFlow: distance / .87 }, 1, 0)
    for (let i = 0; i < cells.length; i += 4) {
      if (cells[i + 2] === 0 && Math.abs(cells[i]) < .5) {
        expect(gaps[i]).toBeCloseTo(cells[i - 3] - cells[i + 1])
        return { height: cells[i + 1], seed: cells[i + 3] }
      }
    }
    throw Error('Missing centre piston')
  }
  const a = middle(.99999), b = middle(1.00001)
  expect(a.seed).toEqual(b.seed)
  expect(a.height).toBeCloseTo(b.height, 3)
})
