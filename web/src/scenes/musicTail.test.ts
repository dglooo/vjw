import { expect, test } from 'vitest'
import { musicTail } from './musicTail'

const pulse = { now: 0, dt: .05, bpm: 120, drop: 1, kick: 1, bass: .64, energy: .56, hold: 3, silent: false }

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
