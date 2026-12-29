import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { sectionMotion, SLABS, snap } from './sectionMotion'

const rest = { kick: 0, snare: 0, hats: 0, build: 0, drop: 0, energy: .7 }
const SIXTH = Math.PI / 3

function play() {
  const move = sectionMotion(), dt = 1 / 60
  let owned = false, now = 0, time = 0
  return (hit: Partial<typeof rest> = {}, action?: ManualDrop['action'], still = false, reset = false) => {
    const { energy, ...v } = { ...rest, drop: +(action === 'start'), ...hit }
    time += dt
    if (!still) now += dt
    const hand: ManualDrop = { action, owned, reversible: false, active: false, reset }
    const pose = move(time, 120, { now, dt, kick: v.kick, bass: .6, energy, silent: still, manualDrop: hand },
      { ...v, rate: 1, intensity: 1, hold: 3, bass: .5, sub: .5, subBody: .5 })
    owned = hand.active
    const slabs = Array.from({ length: SLABS }, (_, i) => i)
    return {
      pose, hand,
      gap: slabs.slice(1).map(i => pose.uLean[4 * i + 2]), // from the near end to the far one
      turn: slabs.map(i => pose.uPlace[4 * i + 3]),
      off: slabs.map(i => Math.hypot(pose.uPlace[4 * i], pose.uPlace[4 * i + 1])), // distance from the axis
    }
  }
}
const run = (frame: ReturnType<typeof play>, n: number, ...args: Parameters<ReturnType<typeof play>>) => {
  let last = frame(...args)
  while (--n > 0) last = frame(...args)
  return last
}

test('a kick opens the middle gap first and the wave reaches both ends', () => {
  const frame = play(), calm = run(frame, 30).gap
  frame({ kick: 1 })
  const early = run(frame, 2).gap
  expect(early[11]).toBeGreaterThan(calm[11] + .1)
  expect(early[0]).toBeCloseTo(calm[0], 2)
  expect(early[22]).toBeCloseTo(calm[22], 2)
  const late = run(frame, 11).gap
  expect(late[0]).toBeGreaterThan(calm[0] + .08)
  expect(late[22]).toBeGreaterThan(calm[22] + .08)
  expect(late[11]).toBeLessThan(early[11])
})

test('every snare snaps another single slab by a sixth of a turn, past the mark and back', () => {
  expect(snap(.1)).toBeGreaterThan(1.05)
  expect(snap(1)).toBeCloseTo(1, 5)
  const frame = play(), struck: number[] = []
  for (let n = 0; n < 6; n++) {
    const before = frame().turn
    frame({ snare: 1 })
    const after = run(frame, 59).turn
    const moved = after.map((a, i) => Math.abs(a - before[i])).flatMap((d, i) => d > .5 ? [i] : [])
    expect(moved).toHaveLength(1)
    expect(Math.abs(after[moved[0]] - before[moved[0]])).toBeGreaterThan(SIXTH - .1)
    expect(Math.abs(after[moved[0]] - before[moved[0]])).toBeLessThan(SIXTH + .1)
    struck.push(moved[0])
  }
  expect(new Set(struck).size).toBe(6)
})

test('a riser or a sinking section level shuts the slabs into one solid; the groove loosens it again', () => {
  for (const tense of [{ build: .2 }, { energy: .35 }]) {
    const frame = play()
    expect(Math.min(...frame().gap)).toBeGreaterThan(.18)
    const { gap, turn, pose } = run(frame, 180, tense)
    expect(pose.shut).toBeGreaterThan(.98)
    expect(Math.max(...gap)).toBeLessThan(.045)
    // One block again: each slab stands a whole number of thirds from the next.
    for (const a of turn) expect(Math.abs(Math.sin(1.5 * (a - turn[0])))).toBeLessThan(.06)
    expect(Math.min(...run(frame, 240).gap)).toBeGreaterThan(.15)
  }
})

test('D bursts the solid at once, holds through silence and folds back into place', () => {
  const frame = play()
  run(frame, 180, { build: 1 })
  expect(frame({}, 'start').hand).toMatchObject({ active: true, busy: true })
  expect(Math.min(...run(frame, 7).off)).toBeGreaterThan(1.8)
  const groove = run(frame, 60, { kick: .3 }).pose.flight
  for (let i = 0; i < 300; i++) expect(frame({}, undefined, true).hand.active).toBe(true)
  const held = frame({}, undefined, true)
  expect(held.pose.flight).toBeGreaterThan(groove + 5) // still flying
  expect(Math.min(...held.off)).toBeGreaterThan(2)
  let last = frame({}, 'release'), n = 0, rolled = 0
  expect(last.hand).toMatchObject({ active: false, busy: true })
  for (; last.hand.busy && n < 300; n++) {
    const next = frame()
    rolled += Math.abs(next.pose.view.roll - last.pose.view.roll)
    last = next
  }
  expect(n).toBeGreaterThan(30)
  expect(n).toBeLessThan(200)
  expect(rolled).toBeLessThan(4) // the turns of the flight are not unwound
  // Nothing moves on after busy ends.
  expect(Math.max(...last.off)).toBeLessThan(.001)
  expect(last.pose.flight % 1).toBe(0)
  expect(frame().hand.busy).toBeFalsy()
})

test('D cannot claim an automatic drop, and a transport reset forgets the gesture', () => {
  // A scene cut in while an old drop still rings does not fire on it.
  expect(run(play(), 5, { drop: 1 }).hand.busy).toBeFalsy()
  const frame = play()
  frame()
  expect(frame({ drop: 1 }).hand).toMatchObject({ active: false, busy: true })
  expect(frame({ drop: 1 }, 'start').hand).toMatchObject({ active: false, busy: true })
  expect(frame({}, 'release').hand.busy).toBe(true)
  run(frame, 200, {}, undefined, true)
  expect(frame().hand.busy).toBeFalsy()
  expect(frame({}, 'start').hand.active).toBe(true)
  run(frame, 20)
  const reset = frame({ drop: 1 }, undefined, false, true)
  expect(reset.hand.active).toBe(false)
  expect(reset.hand.busy).toBeFalsy()
  expect(Math.max(...reset.off)).toBeLessThan(.001)
})
