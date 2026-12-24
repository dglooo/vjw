import { expect, test } from 'vitest'
import type { MaskStats } from '../camera/smooth'
import type { ManualDrop } from '../frame'
import { alterTurn } from './alterEgoMotion'
import { djArcs } from './atletikaArcs'
import { djCrop, djMantle, djType } from './atletikaMotion'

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

test('the live window closes as the upper row descends, stays metal and retraces the same fade', () => {
  const turn = alterTurn()
  // At 120 bpm: .36 s down, one beat held, 1.25 s back up.
  const windowAt = (time: number) => djType(turn(time, 120, Number(time === 0), 1, 1, 0), 1, 0).through
  expect(windowAt(0)).toBe(1)
  const halfway = windowAt(.18)
  expect(halfway).toBeGreaterThan(0)
  expect(halfway).toBeLessThan(1)
  expect(windowAt(.36)).toBe(0)
  expect(windowAt(.76)).toBe(0)
  expect(windowAt(1.12)).toBe(0)
  expect(windowAt(1.485)).toBeCloseTo(halfway)
  expect(windowAt(1.87)).toBeGreaterThan(halfway)
  expect(windowAt(2.12)).toBe(1)
})

test.each([30, 60])('Mantle reverses a partial attack, holds through the groove and returns to the manual floor at %i Hz', fps => {
  const turn = alterTurn(), mantle = djMantle()
  const dt = 1 / fps, floor = .125
  let frame = 0, owned = false
  const draw = (action?: ManualDrop['action']) => {
    const manualDrop = { action, owned, active: false, reversible: false }
    const now = frame * dt, kick = Number(frame++ % (fps / 3) === 0)
    const music = { now, dt, kick, bass: .7, energy: .6, silent: false, manualDrop }
    const reveal = turn(now, 174, Number(action === 'start'), 1, 3, floor, music)
    owned = manualDrop.active
    return mantle(reveal, floor, 1, music)
  }
  for (let i = 0; i < fps / 5; i++) draw()
  expect(draw('start')).toBe(floor)
  for (let i = 0; i < fps / 5; i++) draw()
  const partial = draw()
  expect(partial).toBeGreaterThan(floor)
  expect(partial).toBeLessThan(.5)
  expect(draw('release')).toBeCloseTo(partial - dt / .8)
  expect(draw('start')).toBeCloseTo(partial)
  for (let i = 0; i < 3 * fps; i++) {
    const fire = draw()
    if (i >= fps) expect(fire).toBe(1)
  }
  expect(draw('release')).toBeCloseTo(1 - dt / .8)
  for (let i = 0; i < fps; i++) draw()
  expect(draw()).toBe(floor)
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

test('white and blue strikes each carry heavy channels and fine filaments beside the full spark load', () => {
  const draw = djArcs()
  for (const live of [true, false]) {
    const data = draw(.14, wide, djType(1, 1, .92), 1, live)
    const thick = [0, 0], fine = [0, 0]
    let sparks = 0
    for (let i = 4; i < data.length; i += 6) {
      const power = data[i], channel = data[i + 1]
      if (channel >= 2) sparks++
      else if (power > 1) thick[channel]++
      else if (power > .08 && power < .35) fine[channel]++
    }
    expect(Math.min(...thick)).toBeGreaterThan(25)
    expect(Math.min(...fine)).toBeGreaterThan(500)
    expect(sparks).toBe(2477)
    expect(data.byteLength).toBeLessThan(data.buffer.byteLength)
    expect(data.every(Number.isFinite)).toBe(true)
  }
})

test('the complete old tree fades through a re-strike while new forks wait for their junction', () => {
  const draw = djArcs(), type = djType(1, .6, 0)
  const size = 876 * 6 // first trunk plus its three levels of forks
  const before = draw(.2149, wide, type, 1, true).slice(0, size)
  const start = draw(.215, wide, type, 1, true)
  expect(start.subarray(size, 2 * size)).toEqual(before)
  expect(start.subarray(0, size).every((v, i) => i % 6 !== 4 || v === 0)).toBe(true)

  const mid = draw(.246, wide, type, 1, true)
  expect(mid.subarray(size, 2 * size).every((v, i) =>
    i % 6 === 4 ? v > 0 && v < before[i] : v === before[i])).toBe(true)
  const lit = new Set<string>()
  for (let i = 0; i < size; i += 6) {
    if (!mid[i + 4]) continue
    if (i) expect(lit.has(`${mid[i]},${mid[i + 1]}`)).toBe(true)
    lit.add(`${mid[i + 2]},${mid[i + 3]}`)
  }
  expect(lit.size).toBeGreaterThan(128)
})

test('Tesla connects every moving crown and reserves white for short filaments', () => {
  const draw = djArcs()
  for (const live of [false, true]) for (const reveal of [0, 1]) {
    const layout = djType(reveal, 1, 1.48), aspect = live ? wide : 4 / 3
    const data = draw(.215, aspect, layout, 1, live, true)
    const top = Math.fround(layout.rows[0])
    const contacts = new Set<number>(), strikes = new Set<number>()
    let hairs = 0, longest = 0
    for (let i = 0; i < data.length; i += 6) {
      if (data[i + 5] === 5 && data[i + 1] === top) contacts.add(data[i])
      if (data[i + 5] === 4 && data[i + 3] === top && data[i + 4] > 0) strikes.add(data[i + 2])
      if (data[i + 5] !== 6) continue
      const x = data[i], y = data[i + 1]
      while (data[i + 11] === 6 && data[i + 2] === data[i + 6] && data[i + 3] === data[i + 7]) i += 6
      longest = Math.max(longest, Math.hypot((data[i + 2] - x) * aspect, data[i + 3] - y))
      hairs++
    }
    for (const u of [80, 164, 277, 375, 558, 611, 737, 868]) {
      const x = Math.fround(.5 + (u / 940 - .5) * layout.widths[0])
      expect(contacts.has(x) && strikes.has(x)).toBe(true)
    }
    expect(hairs).toBeGreaterThan(100)
    expect(longest).toBeLessThan(.071)
    expect(data.byteLength).toBeLessThan(data.buffer.byteLength)
    expect(data.every(Number.isFinite)).toBe(true)
  }
})

test('white, cyan and blue leaders reach deep from both borders with live and fallback targets', () => {
  const draw = djArcs(), layout = djType(1, 1, 1.48)
  for (const live of [true, false]) for (const time of [0, .11, .215, .364]) {
    const data = draw(time, live ? wide : 4 / 3, layout, 1, live, true, true)
    const left = new Set<number>(), right = new Set<number>()
    let red = 0
    for (let i = 0; i < data.length; i += 6) {
      const x = data[i], channel = data[i + 5]
      if (channel === 3 && data[i + 4] > .3) red++
      if (x !== Math.fround(-.014) && x !== Math.fround(1.014)) continue
      if (channel !== 0 && channel !== 1 && channel !== 4) continue
      const tip = i + 127 * 6
      if (Math.abs(data[tip + 2] - .5) > .22 || data[tip + 4] < .08) continue
      const side = x < 0 ? left : right
      side.add(channel)
    }
    expect(left).toEqual(new Set([0, 1, 4]))
    expect(right).toEqual(left)
    expect(red).toBeGreaterThan(20)
    expect(data.byteLength).toBeLessThan(data.buffer.byteLength)
    expect(data.every(Number.isFinite)).toBe(true)
  }
})

test('switching crossing leaders off and back restores each seeded Tesla field', () => {
  const draw = djArcs(), layout = djType(1, .6, 0)
  const frame = (crossing: boolean) => draw(.12, wide, layout, 1, true, true, crossing)
  const original = frame(false).slice()
  const incoming = frame(true).slice()
  expect(incoming.length).toBeGreaterThan(original.length)
  expect(frame(false).every((v, i) => v === original[i])).toBe(true)
  expect(frame(true).every((v, i) => v === incoming[i])).toBe(true)
})

test('switching Tesla off restores the original seeded branches and welds', () => {
  const draw = djArcs(), layout = djType(1, .6, 0)
  const original = draw(.12, wide, layout, 1, true).slice()
  draw(.12, wide, layout, 1, true, true)
  const back = draw(.12, wide, layout, 1, true, false)
  expect(back.length).toBe(original.length)
  expect(back.every((v, i) => v === original[i])).toBe(true)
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
