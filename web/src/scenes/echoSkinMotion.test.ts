import { expect, test } from 'vitest'
import { bust } from './echoSkinBust'
import { echoMotion, facePose } from './echoSkinMotion'

test('both loft densities have finite samples and usable normals', () => {
  for (const tile of [false, true]) {
    const data = bust(tile)
    expect(data.every(Number.isFinite)).toBe(true)
    let min = Infinity
    for (let i = 4; i < data.length; i += 8) min = Math.min(min, Math.hypot(data[i], data[i+1], data[i+2]))
    expect(min).toBeGreaterThan(0)
  }
})

test('iris space preserves the raw crop and mirrors only the sideways gesture', () => {
  const p = new Float32Array(478 * 3)
  p.set([.45,.4], 468*3)
  p.set([.55,.4], 473*3)
  p.set([.52,.45], 1*3)
  const direct = facePose(p, 1, false, .4)
  const mirrored = facePose(p, 1, true, .4)
  expect(mirrored.crop).toEqual(direct.crop)
  expect(direct.pose[0]).toBeCloseTo(.44)
  expect(mirrored.pose[0]).toBeCloseTo(-.44)
  expect(mirrored.pose[2]).toBeCloseTo(.64)
})

test('the echo repeats the actual smoothed gesture two beats later across tempo changes and ring wraps', () => {
  const step = echoMotion()
  const poses = Array.from({ length: 661 }, (_, frame) =>
    step(frame / 60, frame <= 600 ? 60 : 120, 0, 'clip', Array(8).fill(Math.sin(frame / 21)), 1))
  // At 10.5 s the preceding beats took one second, then half a second.
  for (const [current, previous] of [[600,480],[630,540],[660,600]]) {
    expect(poses[current].echo[0]).toBeCloseTo(poses[previous].live[0], 6)
  }
})

test('source changes and clock discontinuities discard the previous gesture immediately', () => {
  const step = echoMotion()
  step(5, 120, 0, 'first', Array(8).fill(1), 1)
  for (const [time, source] of [[5.1,'second'], [0,'second'], [8,'second'], [8.1,null]] as const) {
    const { echo, live } = step(time, 120, 0, source)
    expect(echo).toEqual(live)
  }
})

test('Alter Ego delays all four muscles with the head across tempo changes, independently of follow', () => {
  const step = echoMotion()
  const poses = Array.from({ length: 241 }, (_, frame) => {
    const t = frame / 60, value = Math.cos(t * 5)
    const muscles = [.45 + .4*value, .21, .34 - .2*value, .13]
    return step(t, frame <= 180 ? 60 : 120, 0, 'live', Array(8).fill(value), 1, 1, t, muscles)
  })
  for (const [now, then] of [[180,60],[210,120],[240,180]]) {
    for (const i of [0,8,9,10,11]) {
      expect(poses[now].echo[i]).toBeCloseTo(poses[then].live[i], 6)
    }
  }
  const fixed = step(4.1, 120, 0, 'other', undefined, 0, 1, 4.1, [0,1,0,0])
  expect(fixed.live.slice(8)).toEqual([0,1,0,0])
  expect(fixed.echo.slice(8)).toEqual([0,0,0,0])
})

test('camera loss clears both faces and a new source starts with a neutral expression in the echo', () => {
  const step = echoMotion()
  const neutral = [0,0,0,0], grimace = [0,0,.9,0]
  const frame = (t: number, src: string | null, muscles: number[]) =>
    step(t, 120, 0, src, undefined, 0, 1, t, muscles)
  for (let i = 0; i < 4; i++) expect(frame(i / 4, 'a', grimace).echo.slice(8)).toEqual(neutral)
  expect(frame(1, 'a', grimace).echo.slice(8)).toEqual(grimace)
  const lost = frame(1.1, null, neutral)
  expect(lost.live.slice(8)).toEqual(neutral)
  expect(lost.echo.slice(8)).toEqual(neutral)
  expect(frame(1.2, 'b', grimace).echo.slice(8)).toEqual(neutral)
})

test('one sustained gated drop sends one wave and leaves the colours exchanged', () => {
  const step = echoMotion()
  const poses = Array.from({ length: 241 }, (_, i) => step(900 + i / 60, 120, i < 232 || i === 240 ? 1 : 0, null))
  expect(poses[0].swap).toBe(0)
  expect(poses[30].surge).toBe(1)
  expect(poses[150].surge).toBe(0)
  expect(poses[210].swap).toBe(1)
  expect(poses[240].swap).toBe(1)
  expect(step(904.5, 120, 0, null).surge).toBe(1)
  for (let i = 1; i < poses.length; i++) {
    const d = (poses[i].travel - poses[i-1].travel + 1) % 1
    expect(d).toBeLessThan(.012)
  }
})

test('LC-T2 FX slows the exchange, preserving captured gesture history and the drop guard', () => {
  const normal = echoMotion(), slow = echoMotion()
  for (let i = 0; i <= 200; i++) {
    const t = i / 60, pose = Array(8).fill(Math.sin(t)), drop = +(i % 100 === 0)
    const a = normal(t, 120, drop, 'clip', pose, 1)
    const b = slow(t, 120, drop, 'clip', pose, 1, .25, .25 * t)
    expect(b.echo[0]).toBeCloseTo(a.echo[0], 6)
    expect(b.surge).toBe(a.surge)
    if (i === 60) expect(b.swap).toBeLessThan(a.swap)
    if (i === 185) expect(b.swap).toBe(1)
  }
})
