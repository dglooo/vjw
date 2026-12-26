import { expect, test, vi } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import type { FrameInput } from '../frame'
import { FOCAL } from '../gl/view'
import { BUILTIN } from './builtin'
import { flight, wildform2 } from './wildform2'
import { cameraDirector } from './wildformDirection'
import { bodies, wildBind, wildPoints } from './wildformData'

vi.mock('../gl/engine', () => ({}))

test('surface frames follow the sorted wild points while preserving all v1 positions and pigments', () => {
  for (const body of bodies) {
    const base = wildPoints(body, 1024)
    const data = wildPoints(body, 1024, true)
    expect(data.filter((_, i) => i % 7 < 4)).toEqual(base)
    expect(data.every((x, i) => i % 7 !== 4 || Math.abs(Math.hypot(x, data[i + 1], data[i + 2]) - 1) < 1e-6)).toBe(true)
  }
})

test('a build pushes in, one drop flies for 3.5 beats, and held or overlapping drops cannot restart it', () => {
  const step = flight()
  const at = (dt: number, bar: number, drop = false) =>
    step(dt, { confidence: 1, bar, beat: 4 * bar, bpm: 120 }, drop, 2)
  expect(at(0, 0).windup).toBe(0)
  expect(at(3.5, 1.75).windup).toBe(.5)
  expect(at(.1, 1.8, true)).toEqual({ from: 0, to: 1, progress: 0, windup: 0, latched: true, dropFlight: true })
  expect(at(.875, 2.2375).progress).toBe(.5)
  expect(at(.875, 2.675, true).progress).toBe(1)
  expect(at(.875, 2.95, true).to).toBe(1)
  expect(at(.1, 3).to).toBe(2)
})

test('silent playback cycles and seeking backwards resets the bar reference without a cut', () => {
  const step = flight()
  for (let i = 0; i < bodies.length; i++) {
    expect(step(4.75, ZERO_SYNC, false, 2).to).toBe(i)
    expect(step(.25, ZERO_SYNC, false, 2).to).toBe((i + 1) % bodies.length)
  }
  const grid = { confidence: 1, bar: 70, beat: 280, bpm: 120 }
  expect(step(3, grid, false, 2).to).toBe(0)
  expect(step(2, { ...grid, bar: 1 }, false, 2).to).toBe(0)
  expect(step(4, { ...grid, bar: 3 }, false, 2).to).toBe(1)
})

test('a real drop preempts the resting hold just after a scheduled landing at 174 BPM', () => {
  const step = flight()
  const at = (dt: number, bar: number, drop = false) =>
    step(dt, { confidence: .98, bar, beat: 4 * bar, bpm: 174 }, drop, 2)
  at(0, 18)
  expect(at(2.76, 20.01)).toMatchObject({ from: 0, to: 1, progress: 0 })
  expect(at(1.23, 20.7).progress).toBe(1)
  // The app's 174 BPM fixture realigns its beat grid at the drop, 1.76 scene seconds after takeoff.
  expect(at(.53, 20.227, true)).toMatchObject({ from: 1, to: 2, progress: 0 })
})

test('an airborne scheduled change lands before acting once on a brief drop', () => {
  const step = flight()
  const at = (dt: number, drop = false) => step(dt, ZERO_SYNC, drop, 2)
  expect(at(5)).toMatchObject({ to: 1, progress: 0 })
  expect(at(.875, true)).toMatchObject({ to: 1, progress: .5 })
  expect(at(.875)).toMatchObject({ from: 1, to: 2, progress: 0 })
  expect(at(2.5)).toMatchObject({ to: 2, progress: 1 })
})

function rig() {
  const direct = cameraDirector(), step = flight()
  const stock = { yaw: 0, pitch: .04, fit: .94, x: 0, y: 0 }
  let time = 0
  return (bar: number, opts: {
    dt?: number; drop?: boolean; enabled?: boolean; energy?: number; quiet?: boolean; confidence?: number; bpm?: number
  } = {}) => {
    const { dt = .05, drop = false, enabled = true, energy = .86, quiet, confidence = 1, bpm = 120 } = opts
    time += dt
    const sync = { bar, beat: bar * 4, bpm, confidence }
    const levels = { bass: 1, mid: 1, treb: 1 }
    const f: FrameInput = {
      dt, time, sync, width: 1280, height: 720, audioNow: time, onsets: [], lastOnset: null,
      energy: { bands: Float32Array.of(quiet ? 0 : 1), level: levels, att: levels },
    }
    const path = step(dt, sync, drop, 2)
    const result = direct(f, dt, path, stock, enabled, energy, .6)
    const { pitch, fit, y } = result.pose
    expect(FOCAL * Math.sin(pitch) / fit + y).toBeGreaterThan(-.515)
    return { ...result, path, time }
  }
}

test('T-F1: queued late cue survives wrap and correction, samples energy at acceptance and rebases once', () => {
  for (const offset of [0, 4]) {
    const at = rig()
    at(0)
    at(7, { dt: 14 })
    at(7.8)
    const cue = at(7.9 - offset, { drop: true, energy: .14 })
    expect(cue.path).toMatchObject({ latched: true, dropFlight: false })
    expect(cue.decision).toBeUndefined()
    at(7.95 - offset)
    expect(at(8 - offset, { drop: true }).path.latched).toBe(false)
    const next = at(8.1 - offset, { dt: 1.6, energy: .4 })
    expect(next.path).toMatchObject({ latched: false, dropFlight: true })
    expect(next.decision).toMatchObject({
      cue: cue.time, time: next.time, event: 1, phase: 1, energy: .4, anchor: 7.9 - offset, animal: 'panther',
    })
    expect(at(8.2 - offset).decision).toBeUndefined()
    expect(at(10.2 - offset, { dt: 4 }).decision).toMatchObject({ phase: 0, event: 0 })
  }
})

test('T-R4-C5: handoff starts at the last visible pose, resumes the current flight and respects silence hysteresis', () => {
  const at = rig()
  expect(at(0).decision?.label).toBe('move')
  const launch = at(2, { dt: 4 })
  const off = at(2.1, { enabled: false })
  expect(off.pose).toEqual(launch.pose)
  const on = at(2.2)
  expect(on.pose).toEqual(off.pose)
  expect(on.decision).toMatchObject({ reason: 'resume', animal: 'eagle', event: 0 })
  expect(on.path.progress).toBeGreaterThan(off.path.progress)
  expect(at(2.3, { bpm: 0 }).mode).toBe('invalid')
  expect(at(2.4, { energy: NaN }).mode).toBe('invalid')
  expect(at(2.5, { confidence: .29 }).decision?.label).toBe('mirror')
  expect(at(2.6, { quiet: true, dt: .49 }).mode).toBe('directed')
  expect(at(2.7, { quiet: true }).mode).toBe('silent')
  expect(at(2.8, { dt: .2 }).mode).toBe('silent')
  expect(at(2.9).mode).toBe('directed')
})

test('late wolf drop takes Howl, early wolf holds Poise, even with repeated zero-duration draws', () => {
  for (const late of [false, true]) {
    const at = rig()
    at(0)
    for (let i = 1; i <= 5; i++) {
      at(i * .5, { dt: 3, drop: true })
      at(i * .5, { dt: .05 })
    }
    const bar = late ? 7 : 3
    const result = at(bar, { dt: 3, drop: true, energy: .4 })
    expect(result.decision).toMatchObject({ animal: 'wolf', label: late ? 'move' : 'poise' })
    expect(at(bar, { dt: 0, drop: true }).decision).toBeUndefined()
  }
})

test('T-F2: grid loss clears the queued phase without losing or replaying the drop', () => {
  const at = rig()
  at(0)
  at(7, { dt: 14 })
  const cue = at(7.9, { drop: true })
  expect(at(0, { bpm: 0, confidence: 0 }).mode).toBe('invalid')
  expect(at(20).decision).toMatchObject({ reason: 'resume', animal: 'eagle' })
  const accepted = at(20.1, { dt: 1.65 })
  expect(accepted.decision).toMatchObject({
    reason: 'drop', animal: 'panther', phase: 0, anchor: 20, cue: cue.time,
  })
  expect(at(20.2).decision).toBeUndefined()
})

test('R1: only Wildform Director opts in and adds a camera energy binding', () => {
  expect(wildform2.inputs.slice(-2)).toEqual([
    { name: 'directed', label: 'AI camera', type: 'bool', default: false, bindable: false },
    { name: 'cameraEnergy', label: 'Camera energy', type: 'float', min: 0, max: 1, default: 0 },
  ])
  const scene = (id: string) => BUILTIN.find(doc => doc.id === 'builtin:' + id)!
  const stock = scene('wildform2')
  expect(scene('wildform').layers[0].gen).toEqual({ ref: 'native/wildform', bind: wildBind })
  expect(stock.layers[0].gen).toEqual({ ref: wildform2.id, bind: wildBind })
  expect(scene('wildform-director')).toEqual({
    ...stock, id: 'builtin:wildform-director', name: 'Wildform Director', star: true,
    layers: [{
      ...stock.layers[0],
      gen: {
        ref: wildform2.id, values: { directed: true },
        bind: { ...wildBind, cameraEnergy: { source: 'energy', amount: 1, attack: 0, release: 0, min: 0, max: 1 } },
      },
    }],
  })
})

test('O7 no manual queue in a scheduled flight, a musical drop still gets the next flight', () => {
  const step = flight()
  const hand = { action: undefined as 'start' | undefined, owned: false, active: false, busy: false, reversible: false }
  const at = (dt: number, drop = false, manual = false) => {
    hand.action = manual ? 'start' : undefined
    hand.busy = false
    return step(dt, ZERO_SYNC, drop, 2, hand)
  }
  expect(at(5).to).toBe(1)
  expect(hand.busy).toBe(false)
  expect(at(.875, true, true).latched).toBe(false)
  expect(at(.875)).toMatchObject({ to: 1, progress: 1 })
  expect(at(3.25).to).toBe(2)
  expect(at(.5, true).latched).toBe(true)
  expect(hand.busy).toBe(true)
  expect(at(1.25)).toMatchObject({ to: 3, progress: 0 })
  expect(at(1.7).progress).toBeLessThan(1)
  expect(hand.busy).toBe(true)
  expect(at(.1).progress).toBe(1)
  expect(hand).toMatchObject({ busy: false, active: false })
})
