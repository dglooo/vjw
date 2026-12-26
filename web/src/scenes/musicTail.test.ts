import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { alterTurn } from './alterEgoMotion'
import { musicTail } from './musicTail'

const pulse = { now: 0, dt: .05, bpm: 120, drop: 1, kick: 1, bass: .64, energy: .56, hold: 3, silent: false }

test('D1 a manual release halfway into a turn closes from the displayed pose and can reverse again', () => {
  const turn = alterTurn()
  let owned = false
  const step = (now: number, action?: ManualDrop['action'], reveal = 0) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const value = turn(now, 120, +(action === 'start'), 1, 3, reveal, { ...pulse, now, manualDrop })
    owned = manualDrop.active
    return value
  }
  expect(step(0, 'start')).toBe(0)
  expect(step(.18)).toBeCloseTo(.5)
  expect(step(.2, 'release')).toBeLessThanOrEqual(.5)
  const closing = step(.36)
  expect(closing).toBeGreaterThan(.3)
  expect(closing).toBeLessThan(.5)
  expect(step(.38, 'start')).toBeLessThanOrEqual(closing)
  expect(step(.56)).toBeGreaterThan(.6)
  expect(step(.58, 'release', .9)).toBe(.9)
})

test('D2 only an admitted manual rise survives weak beats, silence and a paused clock until release or seek', () => {
  const tail = musicTail()
  let owned = false
  const step = (now: number, drop = 0, action?: ManualDrop['action'], silent = false) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const held = tail({ ...pulse, now, drop, hold: 1, manualDrop, silent })
    owned = manualDrop.active
    return [held, owned]
  }
  expect(step(0, 1)).toEqual([true, false])
  expect(step(.05, 1, 'start')).toEqual([true, false]) // held automatic high
  expect(step(.3)).toEqual([true, false])
  expect(step(.6, .49, 'start')).toEqual([false, false])
  expect(step(.65, 1, 'start')).toEqual([true, true])
  expect(step(.95)).toEqual([true, true])
  expect(step(1.25)).toEqual([true, true])
  for (let i = 1; i <= 40; i++) expect(step(Math.min(2.25, 1.25 + i / 20), 0, undefined, true)).toEqual([true, true])
  expect(step(2.25, 1, 'release')).toEqual([false, false])
  expect(step(2.25, 1, 'start')).toEqual([true, true])
  expect(step(.2)).toEqual([false, false])
})

test('D2 automatic decay cannot be captured by stale ownership or replayed by a held high', () => {
  const tail = musicTail()
  const step = (now: number, drop: number, owned = false) => {
    const manualDrop: ManualDrop = { action: undefined, owned, reversible: false, active: false }
    const on = tail({ ...pulse, now, drop, hold: 1, manualDrop })
    return [on, manualDrop.active, !!manualDrop.busy]
  }
  expect(step(0, 0, true)).toEqual([false, false, false])
  expect(step(.1, 1)).toEqual([true, false, true])
  expect(step(.4, .75, true)).toEqual([true, false, true])
  expect(step(.7, .65, true)).toEqual([false, false, false])
  expect(step(.8, .65)).toEqual([false, false, false])
})

test('D2 only a fresh press can reopen the automatic tail while smoothing is still high', () => {
  const tail = musicTail(), turn = alterTurn()
  let owned = false
  const step = (now: number, start = false) => {
    const manualDrop: ManualDrop = { action: start ? 'start' : undefined, owned, reversible: false, active: false }
    const music = { ...pulse, now, drop: start ? 1 : .65, hold: 1, manualDrop }
    const held = tail(music)
    owned = manualDrop.active
    const pose = turn(now, 120, music.drop, 1, 1, 0, { ...music, manualDrop: { ...manualDrop, active: false } })
    return { held, owned, pose }
  }
  expect(step(0).owned).toBe(false)
  step(.3)
  expect(step(.6).owned).toBe(false)
  expect(step(.9).held).toBe(false)
  const restart = step(1, true)
  expect(restart.owned).toBe(true)
  expect(step(1.2).pose).toBeGreaterThan(restart.pose)
})

test('O1 the actual turning pose counts as busy on the way back, the static reveal floor does not', () => {
  const turn = alterTurn()
  const sample = (now: number) => {
    const manualDrop: ManualDrop = { action: undefined, owned: false, reversible: false, active: false }
    const pose = turn(now, 120, Number(now === 0), 1, 1, .1, { ...pulse, now, manualDrop })
    return [pose, !!manualDrop.busy]
  }
  expect(sample(0)).toEqual([.1, true])
  sample(.4)
  expect(sample(.5)).toEqual([1, true])
  sample(.9)
  expect(sample(1.125)).toEqual([.5, true])
  sample(1.5)
  expect(sample(1.75)).toEqual([.1, false])
})

test('a live drop lasts through a long groove and a fill, then releases on a weaker section', () => {
  const held = musicTail()
  for (let i = 0; i < 1200; i++) {
    const fill = i > 600 && i < 621
    expect(held({ ...pulse, now: i / 20, drop: i ? 0 : 1, kick: i % 10 || fill ? 0 : 1, bass: fill ? .1 : .52 })).toBe(true)
  }
  for (let i = 1200; i < 1240; i++) {
    const on = held({ ...pulse, now: i / 20, drop: 0, bass: .12 + .04 * (i % 2), energy: .25, kick: i % 10 ? 0 : .6 })
    if (i === 1239) expect(on).toBe(false)
  }
})

test('changing strong bass sustains without kicks, a held scalar and a stale clock cannot', () => {
  const held = musicTail()
  for (let i = 0; i < 200; i++) expect(held({ ...pulse, now: i / 20, kick: 0, bass: .53 + .12 * Math.sin(i) })).toBe(true)
  for (let i = 200; i < 240; i++) held({ ...pulse, now: i / 20 })
  expect(held({ ...pulse, now: 12 })).toBe(false)
  for (const frozen of [true, false]) {
    const latch = musicTail()
    expect(latch(pulse)).toBe(true)
    for (let i = 1; i <= 18; i++) latch({ ...pulse, now: frozen ? 0 : i / 20, silent: !frozen })
    expect(latch({ ...pulse, now: frozen ? 0 : .95 })).toBe(false)
  }
})

test.each([30, 60])('a silent half-second fill survives at 174 BPM, extended silence releases at %i Hz', fps => {
  const hold = musicTail()
  let open = false
  for (let i = 0; i < fps * 3; i++) {
    const now = i / fps, silent = (now >= .5 && now < 1) || now >= 2
    open = hold({ ...pulse, now, bpm: 174, dt: 1 / fps, drop: i ? 0 : 1, hold: 16, silent,
      kick: !silent && i % 10 === 0 ? 1 : 0, bass: silent ? 0 : .56 })
    if (now < 2.6) expect(open).toBe(true)
  }
  expect(open).toBe(false)
})
