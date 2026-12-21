import { expect, test } from 'vitest'
import { circuitTree } from './shortCircuitMotion'

test('independent leaders leave a dark gap at rest, and one continuous path reaches both terminals on impact', () => {
  const tree = circuitTree()
  const rest = tree(.3, .304, 0, 0, 0, 0, 1, false)
  const x = Array.from(rest).filter((_, i) => i % 5 === 0 || i % 5 === 2)
  expect(Math.min(...x.map(Math.abs))).toBeGreaterThan(.03)
  expect(Math.min(...x)).toBeLessThan(-.304)
  expect(Math.max(...x)).toBeGreaterThan(.304)

  const bridge = tree(.3, .595, 1, 37, .86, .8, 1, true)
  const middle = 128 * 5
  expect(bridge[0]).toBeLessThan(-.595)
  expect(bridge[middle]).toBeGreaterThan(.595)
  for (const offset of [0, middle]) {
    for (let i = offset; i < offset + middle - 5; i += 5) {
      expect(bridge[i + 2]).toBe(bridge[i + 5])
      expect(bridge[i + 3]).toBe(bridge[i + 6])
    }
  }
  expect(bridge[middle - 3]).toBe(bridge[2 * middle - 3])
  expect(bridge[middle - 2]).toBe(bridge[2 * middle - 2])
})

test('only the extra forks depend on a performer, while a snare changes the leader and a kick displaces its apex', () => {
  const tree = circuitTree()
  const main = (phase: number, recoil: number, live: boolean) => tree(1, .595, 1, phase, recoil, .5, 1, live).slice()
  const empty = main(0, 0, false)
  const dj = main(0, 0, true)
  expect(dj.length).toBeGreaterThan(empty.length)
  expect(dj.slice(0, empty.length)).toEqual(empty)
  const apex = 128 * 5 - 2
  expect(main(0, 1, true)[apex] - dj[apex]).toBeCloseTo(.068)
  expect(main(37, 0, true)[apex]).not.toBe(dj[apex])
  const all = tree(3, .46, .5, 255, -.7, 1, 1.5, true)
  expect(all.byteLength).toBeLessThan(all.buffer.byteLength)
  expect(all.every(Number.isFinite)).toBe(true)
})

test('the corona closes above and below the DJ, with live rays to both sides from crown to waist', () => {
  const tree = circuitTree()
  for (const live of [false, true]) {
    const frame = tree(.3, .466, 1, 37, 0, .5, 0, live, true)
    const tips = [new Set<number>(), new Set<number>()]
    const centre = new Set<number>()
    for (let i = 0; i < frame.length; i += 5) {
      const x = frame[i + 2], y = frame[i + 3]
      if (!frame[i + 4]) continue
      if (x === 0) centre.add(y)
      if (Math.abs(x) === Math.fround(.008)) tips[Number(x > 0)].add(y)
    }
    expect(Math.max(...centre)).toBeGreaterThan(.4)
    expect(Math.min(...centre)).toBeLessThan(-.44)
    for (const side of tips) {
      expect(side.size).toBe(live ? 8 : 0)
      if (live) {
        expect(Math.max(...side)).toBeGreaterThan(.18)
        expect(Math.min(...side)).toBeLessThan(-.42)
      }
    }
  }
})

test('growing, held and fading corona strokes fit the same pool during the camera move', () => {
  const tree = circuitTree()
  for (let tick = 0; tick < 8; tick++) {
    const data = tree(tick / 30, .523, .5, 255, 1, 1, 1.5, false, true, 1, true)
    expect(data.byteLength).toBeLessThan(data.buffer.byteLength)
    expect(data.every(Number.isFinite)).toBe(true)
  }
})

test('the overhead mix keeps a thinner halo and joins four separate arcs above the head at both ring sizes', () => {
  const tree = circuitTree()
  for (const gap of [.466, .523]) {
    const halo = tree(.55, gap, 1, 37, -.7, .5, 0, true, true).slice()
    const frame = tree(.55, gap, 1, 37, -.7, .5, 0, true, true, 1)
    expect(frame[4]).toBeLessThan(halo[4])
    const middle = 128 * 5
    const apex = new Set<number>()
    for (let lane = 0; lane < 4; lane++) {
      const i = halo.length + 2 * middle * lane
      expect(frame[i]).toBeLessThan(-gap)
      expect(frame[i + middle]).toBeGreaterThan(gap)
      expect(frame[i + middle - 3]).toBe(0)
      expect(frame[i + middle - 2]).toBe(frame[i + 2 * middle - 2])
      apex.add(frame[i + middle - 2])
    }
    expect(apex.size).toBe(4)
    expect(Math.min(...apex)).toBeGreaterThan(.26)
  }
})

test('2.4 preserves the entire 2.3 field, adds four high and low paths and six descending forks', () => {
  const tree = circuitTree()
  const draw = (braid: boolean) => tree(.81, .523, 1, 37, .5, .5, 1, true, true, .94, braid)
  const before = draw(false).slice()
  const frame = draw(true)
  expect(before.every((v, i) => frame[i] === v)).toBe(true)
  const extra = frame.subarray(before.length)
  const half = 128 * 5
  const peaks = []
  for (let i = 0; i < 4; i++) {
    const start = 2 * half * i
    expect(extra[start]).toBeLessThan(-.523)
    expect(extra[start + half]).toBeGreaterThan(.523)
    const y = extra[start + half - 2]
    expect(y).toBe(extra[start + 2 * half - 2])
    peaks.push(y)
  }
  expect(Math.min(...peaks)).toBeGreaterThan(.26)
  expect(Math.max(...peaks) - Math.min(...peaks)).toBeGreaterThan(.11)
  const forks = extra.subarray(8 * half)
  for (let i = 0; i < 6; i++) {
    const start = 56 * 5 * i // 32 segments and three 8-segment twigs
    expect(forks[start + 32 * 5 - 2]).toBeLessThan(forks[start + 1] - .1)
  }
})
