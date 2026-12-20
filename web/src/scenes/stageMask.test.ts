import { afterEach, expect, test } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { createDirector } from '../director'
import { flashGate } from '../gl/post'
import { slitPatterns, stageMask as mask } from './stageMask'

afterEach(() => {
  mask.mode = 'Scene'
  for (let i = 0; i < 22; i++) mask.step(.05, 120, 0, i, [])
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
