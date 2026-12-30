import { afterEach, expect, test } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { createDirector } from '../director'
import { flashGate, held } from '../gl/post'
import { masks, slitPatterns, stageMask as mask } from './stageMask'

afterEach(() => {
  masks.seconds = 0
  mask.mode = 'Chevron On'
  masks.release()
  for (let i = 0; i < 22; i++) mask.step(.05, 120, 0, i, [])
})

test('H1 show the default, cycle five figures, restore a direct choice and preselect while hidden', () => {
  masks.toggleVisibility()
  expect(mask.requested).toBe('Chevron On')
  for (const mode of ['Vertical', 'Fine slits', 'Grid', 'Fine chevrons', 'Chevron On']) {
    masks.next()
    mask.step(.05, 120, 0, 0, [])
    expect(mask.mode).toBe(mode)
  }
  masks.select('bars')
  masks.select()
  masks.toggleVisibility()
  expect(mask.requested).toBe('Vertical')
  masks.toggleVisibility()
  masks.next()
  mask.step(.05, 120, 0, 1, [], { mask: 'Grid' })
  expect(mask.status).toMatchObject({ admitted: 'Off', requested: 'Off', saved: 'Fine slits' })
  masks.toggleVisibility()
  expect(mask.requested).toBe('Fine slits')
})

test('reverse wrap preselects fine chevrons while hidden and follows the saved figure', () => {
  masks.select('chevron')
  masks.toggleVisibility()
  masks.next(-1)
  mask.step(.05, 120, 0, 0, [], { mask: 'Grid' })
  expect(mask.status).toMatchObject({ admitted: 'Off', saved: 'Fine chevrons', pending: false })
  masks.toggleVisibility()
  mask.step(.05, 120, 0, 1, [])
  expect(mask.mode).toBe('Fine chevrons')
  expect(mask.pattern).toBe(slitPatterns.fineChevron)
  masks.next(-1)
  expect(mask.requested).toBe('Grid')
})

test('H1 follow the last cue, treat Auto as chevron, and use a pin’s actual frame', () => {
  mask.step(.05, 120, 0, 0, [], { mask: 'Grid' })
  mask.step(.05, 120, 0, 1, [])
  masks.toggleVisibility()
  expect(mask.requested).toBe('Grid')
  masks.release()
  for (let i = 0; i < 6; i++) mask.step(.05, 120, 1, 2 + .05 * i, [], { mask: 'Chevron Auto' })
  expect(mask.opacity).toBe(0)
  masks.toggle()
  mask.step(.05, 120, 0, 3, [], { mask: 'Vertical' })
  masks.toggleVisibility()
  expect(mask.status).toMatchObject({ requested: 'Chevron On', pinned: false })
  masks.release()
  mask.step(.05, 120, 0, 4, [], { mask: 'Chevron Auto' })
  masks.next()
  expect(mask.requested).toBe('Vertical')
  mask.step(.05, 120, 0, 5, [])
  masks.select('grid')
  masks.toggle()
  masks.next()
  expect(mask.status).toMatchObject({ requested: 'Fine slits', pinned: false })
})

test('H2 rapid H and N follow the pending target while admission is denied and retarget at black', () => {
  const times = [10, 10, 10]
  masks.select('grid')
  mask.step(.05, 120, 0, 10, times)
  masks.next()
  mask.step(.05, 120, 0, 10.1, times)
  expect(mask.status).toMatchObject({ requested: 'Fine chevrons', admitted: 'Grid', pending: true })
  masks.next()
  masks.toggleVisibility()
  mask.step(.05, 120, 0, 10.2, times)
  expect(mask.status).toMatchObject({ requested: 'Off', admitted: 'Grid', saved: 'Chevron On' })
  masks.seconds = .2
  masks.toggleVisibility()
  mask.step(.2, 120, 0, 10.4, times)
  expect(mask.status).toMatchObject({ admitted: 'Chevron On', black: 1 })
  masks.next(-1)
  mask.step(.2, 120, 0, 10.6, times)
  expect(mask.status).toMatchObject({ admitted: 'Fine chevrons', black: 1 })
  expect(times).toEqual([10, 10, 10])
  mask.step(.2, 120, 0, 11.1, times)
  expect(mask.status).toMatchObject({ admitted: 'Fine chevrons', black: 0, pending: false })
  expect(times).toEqual([11.1])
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

test('GM1 T8 manual, pin and Open survive rearm and cuts. Release follows the live program', () => {
  const d = createDirector(['a', 'b'])
  const frame = (t: number) => {
    d.update(t, ZERO_SYNC)
    const c = d.cue()
    mask.step(.05, 120, 0, t, [], c?.suspended ? undefined : c?.of)
    return mask.mode
  }
  mask.mode = 'Grid'
  d.arm([{ scene: 'a', bars: 'hold', mask: 'Off' }])
  expect(frame(0)).toBe('Grid')
  d.setHold(true)
  d.cut('b')
  expect(frame(.1)).toBe('Grid')
  masks.toggle()
  d.arm([{ scene: 'a', bars: 'hold', mask: 'Vertical' }])
  expect(frame(.2)).toBe('Grid')
  expect(d.cue()?.suspended).toBe(true)
  expect(masks.hold).toMatchObject({ shape: 'grid', opacity: 1 })
  masks.select()
  expect(masks.pinned).toBe(false)
  expect(frame(.3)).toBe('Off')
  d.arm([{ scene: 'b', bars: 'hold', mask: 'Fine slits' }])
  d.next() // a hand cut suspends the program until a real cue entry
  expect(frame(.4)).toBe('Off')
  expect(d.cue()?.suspended).toBe(false)
  masks.release()
  expect(frame(.5)).toBe('Fine slits')
  d.arm([{ scene: 'b', bars: 'hold', mask: 'Scene' }])
  frame(.6)
  expect(masks.frame.opacity).toBe(0)
  d.arm(null)
  frame(.7)
  expect(masks.frame.opacity).toBe(0)
})

test('GM1 LC-T1 pin keeps partial rhythmic geometry or open. A selector change replaces it', () => {
  masks.toggle()
  mask.step(.05, 120, 1, 0, [], { mask: 'Grid' })
  expect(masks.frame.opacity).toBe(0)
  mask.mode = 'Chevron Auto'
  mask.step(.05, 120, 1, 1, [], { mask: 'Grid' })
  expect(masks.pinned).toBe(false)
  const partial = masks.frame
  expect(partial.opacity).toBeGreaterThan(0)
  expect(partial.opacity).toBeLessThan(1)
  masks.toggle()
  const times: number[] = []
  for (let i = 0; i < 50; i++) {
    mask.step(.05, 120, i % 2, 1 + i * .05, times, { mask: 'Off', stageFx: 'vignette' })
    expect(masks.frame).toEqual(partial)
  }
  expect(mask.weights).toEqual([0, 1])
  expect(times).toEqual([])
  masks.release()
  mask.step(.05, 120, 0, 4, times, { mask: 'Vertical' })
  expect(masks.frame).toMatchObject({ shape: 'bars', opacity: 1 })
})

test('GM2 SB-T11 latest manual swap waits on the shared gate. Cancellation spends nothing', () => {
  const budget = [10, 10]
  mask.step(.05, 120, 0, 10, budget, { mask: 'Grid' })
  expect(budget).toEqual([10, 10, 10])
  masks.select()
  mask.step(.05, 120, 0, 10.1, budget)
  expect(mask.requested).toBe('Off')
  expect(mask.pending).toBe(true)
  expect(mask.mode).toBe('Grid')
  masks.select('grid')
  mask.step(.05, 120, 0, 10.2, budget)
  expect(mask.pending).toBe(false)
  mask.mode = 'Fine slits'
  mask.step(.05, 120, 0, 11, budget)
  expect(mask.mode).toBe('Grid')
  expect(mask.requested).toBe('Fine slits')
  expect(mask.pending).toBe(true)
  masks.select('bars')
  mask.step(.05, 120, 0, 11.001, budget, { mask: 'Grid' })
  expect(mask.mode).toBe('Vertical')
  expect(mask.pending).toBe(false)
  expect(budget).toEqual([11.001])
})

test('GM2 GM3 LC-T2/10 retargets at black, spends once at first light and reverses in place', () => {
  const budget = [10, 10, 10]
  const frame = (now: number, dt = .05) => {
    mask.step(dt, 120, 0, now, budget, { mask: 'Grid' })
    return mask.black
  }
  masks.select('grid')
  expect(frame(10)).toBe(0)
  masks.seconds = .2
  masks.select('bars')
  const first = frame(10.05)
  expect(first).toBeGreaterThan(0)
  expect(first).toBeLessThan(1)
  expect(mask.mode).toBe('Grid')
  masks.select('fine')
  expect(frame(10.1)).toBeCloseTo(.5)
  masks.select('fine')
  frame(10.15)
  expect(frame(10.2)).toBe(1)
  expect(mask.mode).toBe('Fine slits')
  expect(mask.pending).toBe(true)
  masks.select()
  expect(frame(11)).toBe(1)
  expect(mask.requested).toBe('Off')
  expect(budget).toEqual([10, 10, 10])
  expect(frame(11.001)).toBeCloseTo(1 - first)
  expect(mask.mode).toBe('Off')
  expect(masks.frame.opacity).toBe(0)
  expect(frame(11.05)).toBeCloseTo(.5)
  masks.select('chevron')
  expect(frame(11.1)).toBeCloseTo(1 - first)
  expect(mask.mode).toBe('Off')
  expect(frame(11.15)).toBe(1)
  expect(mask.mode).toBe('Chevron On')
  expect(budget).toEqual([11.001])
  masks.toggle()
  expect(frame(11.2, 3)).toBe(0)
  expect(mask.mode).toBe('Chevron On')
  expect(mask.pending).toBe(false)
  expect(budget).toEqual([11.001, 11.2])
})

test('GM3 SB-T4 direct swaps in one draw, large deltas cannot skip black, pin cancels a pending change', () => {
  const budget: number[] = []
  masks.select('grid')
  mask.step(.01, 120, 0, 0, budget)
  masks.select('fine')
  mask.step(.01, 120, 0, .01, budget)
  expect(masks.frame).toMatchObject({ shape: 'fine', opacity: 1 })
  expect(mask.black).toBe(0)
  expect(budget).toEqual([.01])
  masks.seconds = .2
  masks.select()
  mask.step(2, 120, 0, 2, budget)
  expect(mask.black).toBe(1)
  expect(mask.mode).toBe('Off')
  expect(budget).toEqual([.01])
  mask.step(2, 120, 0, 4, budget)
  expect(mask.black).toBe(0)
  expect(budget).toEqual([4])
  masks.select('bars')
  mask.step(.1, 120, 0, 4.1, budget)
  expect(mask.black).toBeCloseTo(.5)
  masks.toggle()
  mask.step(.1, 120, 0, 4.2, budget)
  expect(mask.black).toBe(0)
  expect(masks.frame.opacity).toBe(0)
  expect(mask.pending).toBe(false)
  expect(budget).toEqual([4, 4.2])
})

test('GM2 a pin stops an Auto opening. Resuming the same mode needs fresh admission', () => {
  const budget = [10, 10]
  mask.mode = 'Chevron Auto'
  mask.step(.05, 120, 1, 10, budget)
  const partial = masks.frame
  expect(partial.opacity).toBeCloseTo(.8)
  masks.toggle()
  mask.step(.05, 120, 0, 10.2, budget)
  masks.release()
  const cue = { mask: 'Chevron Auto' } as const
  mask.step(.05, 120, 0, 11, budget, cue)
  expect(masks.frame).toEqual(partial)
  mask.step(.05, 120, 0, 11.001, budget, cue)
  expect(masks.frame.opacity).toBeLessThan(partial.opacity)
  expect(budget).toEqual([11.001])
})

// plan_multicam S2.1 (G2): each place that admits an onset, brought to its frame for free and then stepped at t = 10 on
// `budget`. True: it got through. Only the drop's own onset is the drop's; a change is a change, also on the drop's frame.
const auto = { mask: 'Chevron Auto' } as const
const admitters: [string, (budget: number[]) => boolean][] = [
  ['a manual change', (budget) => {
    masks.select('grid')
    mask.step(.05, 120, 0, 0, [])
    masks.select('bars')
    mask.step(.05, 120, 0, 10, budget)
    return mask.mode === 'Vertical'
  }],
  ['a cue change', (budget) => {
    mask.step(.05, 120, 0, 0, [], { mask: 'Grid' })
    mask.step(.05, 120, 0, 10, budget, auto)
    return mask.mode === 'Chevron Auto'
  }],
  ['a cue change on the drop’s frame', (budget) => {
    mask.step(.05, 120, 0, 0, [], { mask: 'Grid' })
    mask.step(.05, 120, 1, 10, budget, auto)
    return mask.mode === 'Chevron Auto' && mask.opacity < 1
  }],
  ['the return from black', (budget) => {
    masks.seconds = .2
    masks.select('grid')
    for (const t of [0, 1]) mask.step(.2, 120, 0, t, [])
    masks.select('bars')
    mask.step(.2, 120, 0, 2, [])
    expect(mask.black).toBe(1)
    mask.step(.1, 120, 0, 10, budget)
    return mask.black < 1
  }],
  ['the quiet opening on beat 10', (budget) => {
    for (let i = 0; i <= 99; i++) mask.step(.05, 120, 0, 0, [], auto)
    expect(mask.opacity).toBe(1)
    mask.step(.08, 240, 0, 10, budget, auto)
    return mask.opacity < 1
  }],
  ['the drop', (budget) => {
    mask.step(.05, 120, 0, 0, [], auto)
    mask.step(.05, 120, 1, 10, budget, auto)
    return mask.opacity < 1
  }],
]

test.each(admitters)('S2.1 the budget beside a waiting camera take: %s', (name, admitted) => {
  try {
    for (const slots of [0, 2])
      for (const budget of [[], [9.5], [9.5, 9.6], [9.5, 9.6, 9.7]]) {
        const spent = budget.length, fits = spent < 3 - (name === 'the drop' ? 0 : slots)
        held.n = slots
        expect(admitted(budget), `${slots} held, ${spent} spent`).toBe(fits)
        expect(budget).toHaveLength(spent + Number(fits))
        held.n = 0
        masks.seconds = 0
        masks.release()
        mask.step(0, 0, 0, 0, [])
      }
  } finally {
    held.n = 0
  }
})
