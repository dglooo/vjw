import { expect, test } from 'vitest'
import { paradoxFlight } from './paradoxFlight'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }

test('a held kick seats one tread, overlaps extend the bridge and silence unseats the far treads first', () => {
  const { update, centres, sizes } = paradoxFlight()
  const start = update(rest, 0, 1), pose = centres.slice()
  const kick = { ...rest, kick: 1, density: .14 }
  for (let i = 0; i < 4; i++) update(kick, .1, 1)
  expect(update(kick, .1, 1).reach).toBeCloseTo(1)
  const dense = { ...rest, density: .94 }
  for (let i = 0; i < 7; i++) {
    update(dense, .1, 1)
    update({ ...dense, kick: 1 }, .1, 1)
  }
  // Sample 200 ms after the final onset while the other voices still support the bridge.
  expect(update(dense, .1, 1).reach).toBeGreaterThan(6.95)
  const treads = Array.from(centres.keys()).filter(i => i % 4 === 3 && centres[i] === 4)
  expect(treads).toHaveLength(7)
  const near = sizes[treads[0] - 1], far = sizes[treads[6] - 1]
  for (let i = 0; i < 10; i++) update(rest, .1, 1)
  expect(sizes[treads[6] - 1]).toBeLessThan(far)
  expect(sizes[treads[0] - 1]).toBe(near)
  expect(update({ ...rest, reset: true }, .1, 1)).toEqual(start)
  expect(centres).toEqual(pose)
})

test('the snare swings the ceiling independently of the red chips on hats', () => {
  const { centres, turns, update } = paradoxFlight()
  update(rest, 0, 1)
  const first = (kind: number) => centres.findIndex((v, i) => i % 4 === 3 && v === kind) - 3
  const ceiling = first(3), lip = first(5), turn = turns[ceiling + 2], chip = centres[lip + 2]
  update({ ...rest, snare: 1 }, 0, 1)
  expect(turns[ceiling + 2]).not.toBe(turn)
  expect(centres[lip + 2]).toBe(chip)
  update({ ...rest, hats: 1 }, 0, 1)
  expect(centres[lip + 2]).toBeGreaterThan(chip)
})
