import { afterEach, expect, test } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { createDirector } from '../director'
import { flashGate } from '../gl/post'
import { liveMasks, slitPatterns, stageMask as mask, wall, type MaskFrame } from './stageMask'

afterEach(() => {
  mask.mode = 'Scene'
  for (let i = 0; i < 22; i++) mask.step(.05, 120, 0, i, [])
})

test('AP-T9 stage strength retargets and releases both axes through the shared ramp', () => {
  const budget = [0, .1, .2]
  function step(dt: number, stageFx: 'scanlines' | 'vignette', strength?: number) {
    const [a, b] = mask.weights
    mask.step(dt, 120, 0, .4, budget, { stageFx }, strength)
    const [scan, edge] = mask.weights
    const limit = Math.max(0, Math.min(.05, dt))
    expect(Math.max(Math.abs(scan - a), Math.abs(edge - b))).toBeLessThanOrEqual(limit + 1e-12)
    expect(Math.min(scan, edge)).toBeGreaterThanOrEqual(0)
    expect(scan + edge).toBeLessThanOrEqual(1 + 1e-12)
  }
  for (let i = 0; i < 20; i++) step(1, 'scanlines')
  expect(mask.weights).toEqual([1, 0])
  for (let i = 0; i < 10; i++) step(.05, 'vignette')
  for (const w of mask.weights) expect(w).toBeCloseTo(.5)
  step(.05, 'vignette', 0)
  for (const w of mask.weights) expect(w).toBeCloseTo(.45)
  for (const dt of [-1, 0, .01, .03, .02, .05]) step(dt, 'scanlines', .7)
  for (let i = 0; i < 20; i++) step(.05, 'vignette', .3)
  expect(mask.weights).toEqual([0, .3])
  for (let i = 0; i < 10; i++) step(.05, 'scanlines', 0)
  expect(mask.weights).toEqual([0, 0])
  expect(budget).toEqual([0, .1, .2])
})

test('T6 a full budget keeps both consumers on the admitted mode through a pending release', () => {
  const times = [0, .1]
  mask.step(.05, 120, 0, .2, times, { mask: 'Vertical' })
  expect(times).toEqual([0, .1, .2])
  mask.mode = 'Fine slits'
  mask.step(.05, 120, 0, .3, times, { mask: 'Off' })
  mask.step(.05, 120, 0, .4, times) // disarm
  mask.mode = 'Scene'
  mask.step(.05, 120, 0, 1, times)
  expect(mask.mode).toBe('Vertical')
  expect(mask.pattern).toBe(slitPatterns.bars)
  expect(mask.opacity).toBe(1)
  mask.step(.05, 120, 0, 1.001, times)
  expect(mask.mode).toBe('Scene')
  expect(mask.opacity).toBe(0)
  expect(times).toEqual([.1, .2, 1.001])
  mask.mode = 'Off'
  mask.step(.05, 120, 0, 1.01, times)
  expect(mask.mode).toBe('Off')
  expect(times).toEqual([.1, .2, 1.001])
})

test('T6 only a simultaneous Auto opening shares its geometry onset', () => {
  const times = [0, .1]
  const cue = { mask: 'Chevron Auto' } as const
  mask.step(.05, 120, 1, .2, times, cue)
  expect(mask.opacity).toBeLessThan(1)
  expect(times).toEqual([0, .1, .2])
  expect(flashGate(1, { prev: 0, blocked: false }, times, .2)).toBe(0)
  mask.step(.05, 120, 0, 2, times, { mask: 'Scene' })
  mask.step(.05, 120, 0, 2.1, times, cue)
  mask.step(.05, 120, 1, 2.2, times, cue)
  expect(times).toEqual([2, 2.1, 2.2])
})

test('T8 repeated retargets, stand-in and rearm use the latest default and never spend a fourth onset', () => {
  const times: number[] = []
  const d = createDirector(['a'])
  const frame = (t: number) => {
    d.update(t, ZERO_SYNC)
    const c = d.cue()
    mask.step(.05, 120, 0, t, times, c?.suspended ? undefined : c?.of)
    expect(times.length).toBeLessThanOrEqual(3)
    return mask.mode
  }
  mask.mode = 'Vertical'
  d.arm([{ scene: 'a', bars: 'hold', mask: 'Off' }])
  expect(frame(0)).toBe('Off')
  mask.mode = 'Fine slits'
  d.setHold(true)
  expect(frame(.05)).toBe('Off')
  d.arm([{ scene: 'a', bars: 'hold', mask: 'Scene' }])
  expect(frame(.1)).toBe('Scene')
  d.cut('a')
  expect(frame(.2)).toBe('Fine slits')
  d.arm([{ scene: 'a', bars: 'hold', mask: 'Vertical' }])
  expect(frame(.3)).toBe('Fine slits')
  d.next()
  expect(frame(.4)).toBe('Fine slits')
  d.arm(null)
  expect(frame(.5)).toBe('Fine slits')
  expect(times).toEqual([0, .1, .2])
  mask.mode = 'Scene' // cancellation restored manual control despite a full budget
  expect(frame(.6)).toBe('Scene')
})

const fine: MaskFrame = { kind: 'gaze', shape: 'fine', gap: .37, opacity: .8 }
const branch = (m: ReturnType<typeof liveMasks>, id: string, frame?: MaskFrame, paid = false) => {
  m.begin(id)
  const native = frame && m.draw(frame, paid)
  const replacement = m.end()
  return { native, replacement }
}

test('LC-T1 pin chooses the displayed branch, persists through Clean, and uses just one shutter', () => {
  for (const mix of [.01, .5]) {
    const m = liveMasks()
    const incoming = wall(.61)
    m.step(.05, 1, [], 'Scene', 0, false)
    branch(m, 'gaze', fine)
    branch(m, 'acid', incoming)
    m.present('gaze', 'acid', mix)
    m.draw(wall(.2)) // a draw outside a presented branch cannot change the winner
    m.toggle()
    expect(m.hold).toEqual(mix < .5 ? fine : incoming)
    m.step(.05, 2, [], 'Vertical', 1, false)
    expect(m.stage.opacity).toBe(0)
    expect(branch(m, 'clean').replacement).toEqual(m.hold)
    for (const [id, frame] of [['gaze', fine], ['acid', incoming]] as const) {
      const { native, replacement } = branch(m, id, frame)
      expect(replacement ?? native).toEqual(m.hold)
      if (replacement) expect(native?.opacity).toBe(0)
    }
  }
})

test('LC-T1 an open introduction remains open, a sole shot wins, visible stage has priority', () => {
  const m = liveMasks()
  m.step(.05, 1, [], 'Scene', 0, false)
  branch(m, 'clean')
  m.present('clean', null, 0)
  m.toggle()
  expect(m.hold?.opacity).toBe(0)
  expect(branch(m, 'clean').replacement).toBeUndefined()
  const b = liveMasks()
  b.step(.05, 1, [], 'Scene', 0, false)
  branch(b, 'only', fine)
  b.present('only', 'missing', .99)
  expect(b.frame).toEqual(fine)
  b.step(.05, 2, [], 'Vertical', 1, true)
  branch(b, 'only', fine)
  for (let i = 0; i < 11; i++) {
    b.step(.05, 2 + i * .05, [], 'Vertical', 1, false)
    branch(b, 'only', fine)
  }
  b.present('only', null, 0)
  b.toggle()
  expect(b.hold).toMatchObject({ shape: 'bars', kind: 'stage', opacity: 1 })
})

test('LC-T2/10 blocked opening waits through 11, swaps through clear and releases to the current cue', () => {
  const m = liveMasks()
  const budget = [10, 10, 10]
  m.seconds = .2
  function frame(now: number) {
    m.step(.05, now, budget, 'Vertical', 1, false)
    branch(m, 'a')
    m.present('a', null, 0)
    return m.frame
  }
  expect(frame(10).shape).toBe('bars')
  m.select('fine')
  expect(frame(10.1).opacity).toBe(1)
  m.select('chevron')
  expect(frame(11).opacity).toBe(1)
  expect(m.pending).toBe(true)
  const frames = Array.from({ length: 8 }, (_, i) => frame(11.01 + .05 * i))
  expect(frames[0].opacity).toBeCloseTo(.84375)
  expect(frames[3].opacity).toBe(0)
  expect(frames[7]).toMatchObject({ shape: 'chevron', opacity: 1 })
  expect(budget).toEqual([11.01])
  m.select('fine')
  frame(11.5)
  m.release()
  for (let i = 0; i < 9; i++) frame(11.55 + i * .05)
  expect(m.frame).toMatchObject({ shape: 'bars', opacity: 1 })
  expect(m.pending).toBe(false)
})

test('LC-T1 a later scene enters at authored strength after a completed release', () => {
  const m = liveMasks()
  m.step(.05, 0, [], 'Scene', 0, false)
  branch(m, 'clean')
  m.present('clean', null, 0)
  m.toggle()
  m.release()
  m.step(.05, 1, [], 'Scene', 0, false)
  branch(m, 'clean')
  m.present('clean', null, 0)
  expect(m.pending).toBe(false)
  expect(branch(m, 'next', fine).native).toEqual(fine)
})

test('SB-T11 Grid holds at a full budget and reports a pending return until admission', () => {
  const budget = [0, .1]
  mask.step(.05, 120, 0, .2, budget, { mask: 'Grid' })
  expect(mask.mode).toBe('Grid')
  expect(mask.pattern).toBe(slitPatterns.grid)
  expect(mask.pending).toBe(false)
  mask.step(.05, 120, 0, 1, budget, { mask: 'Off' })
  expect(mask.requested).toBe('Off')
  expect(mask.mode).toBe('Grid')
  expect(mask.pending).toBe(true)
  expect(budget).toEqual([0, .1, .2])
  mask.step(.05, 120, 0, 1.01, budget, { mask: 'Off' })
  expect(mask.mode).toBe('Off')
  expect(mask.pending).toBe(false)
  expect(budget).toEqual([.1, .2, 1.01])
})

test('SB-T4 a pinned Grid survives the Photo cut and clears before the vertical shutter', () => {
  const m = liveMasks()
  const budget: number[] = []
  function frame(i: number, mode: 'Grid' | 'Vertical' | 'Off') {
    m.step(.05, i * .05, budget, mode, Number(mode !== 'Off'), false)
    branch(m, 'portrait')
    m.present('portrait', null, 0)
    return m.frame
  }
  expect(frame(0, 'Grid')).toMatchObject({ kind: 'stage', shape: 'grid', opacity: 1 })
  m.toggle()
  expect(frame(1, 'Off')).toMatchObject({ kind: 'stage', shape: 'grid', opacity: 1 })
  m.seconds = .2
  m.release()
  const frames = Array.from({ length: 8 }, (_, i) => frame(i + 2, 'Vertical'))
  expect(frames[0].shape).toBe('grid')
  expect(frames[3].opacity).toBe(0)
  expect(frames[7]).toMatchObject({ kind: 'stage', shape: 'bars', opacity: 1 })
  expect(m.pending).toBe(false)
  expect(budget).toEqual([.1])
})
