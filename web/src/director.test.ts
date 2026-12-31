import { legacyEyes } from './legacyEyes.fixture'
import { describe, expect, test } from 'vitest'
import { createSettings, toggleAnalysis } from './audio/settings'
import { gain } from './bind'
import { ZERO_SYNC, type Sync } from './audio/sync'
import { AUTOPILOT, createDirector, createIntro, parseAutopilot, type Autopilot, type Director, type DirectorOpts, type Shot } from './director'
import { compositionCue, readBars, type Cue } from './setlist'
import { span } from './composition'
import { presetGuard, presetNode } from './presetNode'
import type { SceneDoc } from './doc'
import type { EffectDef } from './fx/types'

const playlist = ['tunnel', 'spectrum', 'particles', 'glitch']

type Frame = Shot & { t: number }

/** A (c) fixture: by default `bar` advances 1 per second (240 BPM), so bar n is at n s. */
const bars = (confidence: (t: number) => number, bar = (t: number) => t) => (t: number): Sync =>
  ({ bpm: 240, beat: 4 * bar(t), bar: bar(t), confidence: confidence(t) })

/** Updates at frame times i / 60 from t0 to t1 s; returns a copy of every shot with its time. */
function frames(d: Director, t0: number, t1: number, sync: (t: number) => Sync = () => ZERO_SYNC): Frame[] {
  const out: Frame[] = []
  for (let i = Math.round(t0 * 60); i <= Math.round(t1 * 60); i++) out.push({ t: i / 60, ...d.update(i / 60, sync(i / 60))! })
  return out
}
/** The frame at t (a multiple of 0.05, so i / 60 equals the literal exactly). */
const at = (s: Frame[], t: number) => s.find((x) => x.t === t)!
/** Each fade's first frame: [t, from, to]. */
const fades = (s: Frame[]) => s.filter((x, i) => x.to && x.to !== s[i - 1]?.to).map((x) => [x.t, x.from, x.to])
/** The first frame at or after t. */
const on = (t: number) => Math.ceil(t * 60) / 60
/** The playlist's shot length (the top bar's ⟳ chip), over the default (128 bars). Most tests here were written for
 *  the lengths before it (2026-11-21): 30 s on the clock, or 16 bars on the grid (unsure: 16 bars at 174 BPM, ≈ 22 s). */
const auto = (a: Partial<Autopilot>) => ({ auto: () => ({ ...AUTOPILOT, ...a }) })
const S30 = auto({ mode: 'seconds', seconds: 30 })
const B16 = auto({ bars: 16 })

describe('time fallback (no confident phase)', () => {
  test('a 2 s fade every 30 s, in playlist order, wrapping after the 4th scene', () => {
    const s = frames(createDirector(playlist, S30), 0, 125)
    expect(s.filter((x) => x.t < 30).every((x) => x.from === 'tunnel' && x.to === null)).toBe(true)
    expect(at(s, 30)).toMatchObject({ from: 'tunnel', to: 'spectrum', mix: 0 })
    expect(at(s, 31).mix).toBeCloseTo(0.5, 9)
    expect(at(s, 31.95)).toMatchObject({ from: 'tunnel', to: 'spectrum' })
    expect(at(s, 32.05)).toMatchObject({ from: 'spectrum', to: null, mix: 0 })
    const starts = s.filter((x) => x.to && x.mix === 0).map((x) => [x.t, x.from, x.to])
    expect(starts).toEqual([
      [30, 'tunnel', 'spectrum'],
      [60, 'spectrum', 'particles'],
      [90, 'particles', 'glitch'],
      [120, 'glitch', 'tunnel'],
    ])
  })

  test('lock (setHold) stops the autopilot, ←/→ still switch, and unlocking resumes it', () => {
    const d = createDirector(playlist, S30)
    d.setHold(true)
    expect(frames(d, 0, 100).every((x) => x.from === 'tunnel' && x.to === null)).toBe(true)
    d.next()
    expect(d.update(100.05, ZERO_SYNC)).toMatchObject({ from: 'tunnel', to: 'spectrum', mix: 0 })
    expect(frames(d, 102.1, 200).every((x) => x.from === 'spectrum' && x.to === null)).toBe(true)
    d.setHold(false) // overdue: the autopilot fades on at once, from mix ≈ 0
    const resumed = d.update(200 + 1 / 60, ZERO_SYNC)
    expect(resumed).toMatchObject({ from: 'spectrum', to: 'particles' })
    expect(resumed!.mix).toBeLessThan(0.01)
  })

  test('prev from the first scene wraps to the last; ←/→ mid-fade make the incoming scene current at once', () => {
    const d = createDirector(playlist, S30)
    d.update(0, ZERO_SYNC)
    d.prev()
    expect({ ...d.update(0.1, ZERO_SYNC) }).toEqual({ from: 'tunnel', to: 'glitch', mix: 0 })
    expect(d.update(1.1, ZERO_SYNC)!.mix).toBeCloseTo(0.5, 9) // a 2 s fade without a confident phase
    d.next()
    expect({ ...d.update(1.2, ZERO_SYNC) }).toEqual({ from: 'glitch', to: 'tunnel', mix: 0 })
    expect(frames(d, 3.3, 31.15).every((x) => x.from === 'tunnel' && x.to === null)).toBe(true)
    expect(d.update(31.2, ZERO_SYNC)).toMatchObject({ from: 'tunnel', to: 'spectrum', mix: 0 }) // 30 s after the key
  })
})

describe('confident phase: bar lines', () => {
  test('switches on the bar line 16 bars after the last switch, fading over exactly 1 bar', () => {
    const s = frames(createDirector(playlist, B16), 0, 40, bars(() => 0.9))
    expect(s.filter((x) => x.t < 16).every((x) => x.to === null)).toBe(true) // 16 s: before the time rule (≈ 22 s) would
    expect(at(s, 16)).toMatchObject({ from: 'tunnel', to: 'spectrum', mix: 0 })
    expect(at(s, 16.5).mix).toBeCloseTo(0.5, 9)
    expect(at(s, 16.95)).toMatchObject({ to: 'spectrum' })
    expect(at(s, 17.05)).toMatchObject({ from: 'spectrum', to: null })
    expect(at(s, 32)).toMatchObject({ from: 'spectrum', to: 'particles', mix: 0 })
  })

  test('no switch during the first 2 bars of confidence, then on the next bar line', () => {
    const s = frames(createDirector(playlist, B16), 0, 21, bars((t) => (t < 17.5 ? 0 : 0.9)))
    expect(s.filter((x) => x.t < 20).every((x) => x.to === null)).toBe(true) // due since bar 16, confident from 19.5
    expect(at(s, 20)).toMatchObject({ to: 'spectrum', mix: 0 })
  })

  test('confidence dropping to 0 mid-run falls back to the time rule: the 16 bars at 174 BPM', () => {
    const s = frames(createDirector(playlist, B16), 0, 50, bars((t) => (t < 20 ? 0.9 : 0)))
    const due = 16 + (16 * 240) / 174 // ≈ 38.07 s: 16 bars of 4 beats at 174 BPM after the bar-16 switch
    expect(fades(s)).toEqual([
      [16, 'tunnel', 'spectrum'],
      [on(due), 'spectrum', 'particles'],
    ])
    expect(at(s, 16).mix).toBe(0)
    expect(s.find((x) => x.t === on(due))!.mix).toBeCloseTo((on(due) - due) / 2, 9) // on time: faded by the frame's lag
  })

  test('a sync reset (bar jumps back to 0) mid-fade neither rewinds the fade nor stalls the autopilot', () => {
    const s = frames(createDirector(playlist, B16), 0, 40, bars(() => 0.9, (t) => (t < 16.5 ? t : t - 16.5)))
    expect(at(s, 16.55).mix).toBeGreaterThan(at(s, 16.45).mix)
    expect(at(s, 17.6)).toMatchObject({ from: 'spectrum', to: null }) // the new count isn't confident yet: on seconds
    expect(at(s, 32.5)).toMatchObject({ from: 'spectrum', to: 'particles', mix: 0 }) // 16 bars into the new count
  })
})

describe('setPlaylist and peek', () => {
  test('setPlaylist keeps the current scene, mid-fade too; then → and the autopilot follow the new order', () => {
    const d = createDirector(playlist, S30)
    d.update(0, ZERO_SYNC)
    d.next()
    d.update(0.1, ZERO_SYNC) // tunnel → spectrum, a 2 s fade
    d.setPlaylist(['particles', 'glitch', 'spectrum', 'tunnel'])
    const mid = { ...d.update(1.1, ZERO_SYNC) }
    expect(mid).toMatchObject({ from: 'tunnel', to: 'spectrum' }) // the fade goes on
    expect(mid.mix).toBeCloseTo(0.5, 9)
    d.next()
    expect({ ...d.update(1.2, ZERO_SYNC) }).toEqual({ from: 'spectrum', to: 'tunnel', mix: 0 })
    expect(d.update(31.2, ZERO_SYNC)).toMatchObject({ from: 'tunnel', to: 'particles', mix: 0 }) // wraps in the new order
  })

  test('removing the current scene: it plays on, and the next switch continues from the slot it left', () => {
    // After `secs` of the time fallback, playlist[secs / 30] is current; then it's dropped and a key decides.
    const dropThenKey = (secs: number, ids: string[], key: 'next' | 'prev') => {
      const d = createDirector(playlist, S30)
      frames(d, 0, secs)
      d.setPlaylist(ids)
      d[key]()
      return { ...d.update(secs + 0.05, ZERO_SYNC) }
    }
    const noSpectrum = ['tunnel', 'particles', 'glitch']
    expect(dropThenKey(32.05, noSpectrum, 'next')).toEqual({ from: 'spectrum', to: 'particles', mix: 0 }) // not glitch
    expect(dropThenKey(32.05, noSpectrum, 'prev')).toEqual({ from: 'spectrum', to: 'tunnel', mix: 0 })
    // glitch's slot 3 is past the end of the shorter list: clamped there, so → wraps to the first scene
    expect(dropThenKey(92.05, ['tunnel', 'spectrum'], 'next')).toEqual({ from: 'glitch', to: 'tunnel', mix: 0 })
  })

  test('peek() matches the scene next() then fades to: mid-fade, after a reorder, after a drop; and the autopilot', () => {
    const d = createDirector(playlist, S30)
    const peeked: string[] = []
    const went: (string | null)[] = []
    const press = (t: number) => {
      peeked.push(d.peek()!)
      d.next()
      went.push(d.update(t, ZERO_SYNC)!.to)
    }
    d.update(0, ZERO_SYNC)
    press(0.1)
    press(0.2) // mid-fade
    d.setPlaylist(['glitch', 'particles', 'tunnel'])
    press(0.3)
    d.setPlaylist(['spectrum', 'glitch']) // the incoming tunnel is dropped mid-fade
    press(0.4)
    peeked.push(d.peek()!)
    went.push(d.update(31, ZERO_SYNC)!.to) // the autopilot, 30 s after the last key
    expect(went).toEqual(peeked)
    expect(peeked).toEqual(['spectrum', 'particles', 'tunnel', 'spectrum', 'glitch'])
  })
})

describe('public rotation', () => {
  const ordered = { source: 'list:show', order: 'ordered' } as const
  const shuffle = { ...ordered, order: 'shuffle' } as const
  const ids = ['A', 'B', 'C', 'D']

  test('ROT T3–4 pending, explicit empty, singleton and an empty edit never pick a fallback', () => {
    const d = createDirector(null, S30)
    expect(d.cut('A')).toBe(false)
    d.next()
    expect(d.update(1, ZERO_SYNC)).toBeNull()
    d.setPlaylist([], ordered)
    d.next()
    d.drop()
    expect(d.peek()).toBeUndefined()
    expect(d.pending()).toBe(false)
    expect(d.update(999, ZERO_SYNC)).toBeNull()
    d.setPlaylist(['A'], ordered)
    d.drop()
    expect(d.update(1000, ZERO_SYNC)).toBeNull()
    d.next()
    expect(d.update(1001, ZERO_SYNC)).toEqual({ from: 'A', to: null, mix: 0 })
    expect(d.update(1031, ZERO_SYNC)).toEqual({ from: 'A', to: null, mix: 0 })
    expect(d.switches()).toBe(2)
    expect(d.due()).toBe(30)
    d.setPlaylist([], ordered)
    d.prev()
    d.drop()
    expect(d.update(2000, ZERO_SYNC)?.from).toBe('A')
    expect(d.due()).toBe(Infinity)
    expect(d.switches()).toBe(2)
  })

  test('ROT T4–5 named endpoints ignore the All slot, off-pool take is deliberate, stale cut is refused', () => {
    const d = createDirector(null, { ...S30, slot: () => 2, canTake: id => id !== 'private' })
    d.setPlaylist(ids, ordered)
    expect(d.update(0, ZERO_SYNC)?.from).toBe('A')
    d.prev()
    expect(d.update(1, ZERO_SYNC)?.to).toBe('D')
    expect(d.cut('X')).toBe(true)
    d.prev()
    expect(d.update(2, ZERO_SYNC)?.to).toBe('D')
    d.cut('X')
    expect(d.peek()).toBe('A')
    expect(d.cut('private')).toBe(false)
    expect(d.update(3, ZERO_SYNC)?.from).toBe('X')
    expect(d.update(33, ZERO_SYNC)?.to).toBe('A')
    d.setPlaylist(ids, { source: 'all', order: 'ordered' })
    d.cut('X')
    expect(d.peek()).toBe('C')
  })

  test('ROT T4/T8 an excluded destination may finish, but a new drop cannot pick it', () => {
    const d = createDirector(null)
    d.setPlaylist(ids, ordered)
    d.next()
    const fade = d.update(0, ZERO_SYNC)
    d.setPlaylist(['C', 'D'], ordered)
    expect(d.update(.4, ZERO_SYNC)).toMatchObject({ from: 'A', to: 'B', mix: .2 })
    d.drop()
    expect(fade).toEqual({ from: 'C', to: null, mix: 0 })
    expect(d.peek()).toBe('D')
    d.next()
    d.update(1, ZERO_SYNC)
    d.setPlaylist([], ordered)
    d.drop()
    expect(d.update(4, ZERO_SYNC)).toEqual({ from: 'D', to: null, mix: 0 })
  })

  test('ROT T6 two complete shuffled cycles, no draw on lookahead, no repeat on refill', () => {
    let draws = 0
    const d = createDirector(null, { random: () => (++draws * .31) % 1 })
    d.setPlaylist(ids, shuffle)
    const played = [d.update(0, ZERO_SYNC)!.from]
    for (let t = 1; t < 9; t++) {
      const start = draws
      const next = d.peek()
      d.setPlaylist([...ids], { ...shuffle })
      expect(d.peek()).toBe(next)
      expect(draws).toBe(start)
      d.next()
      expect(d.update(t, ZERO_SYNC)?.to).toBe(next)
      played.push(next!)
    }
    for (const offset of [0, 4]) {
      expect(played.slice(offset, offset + 4).sort()).toEqual(ids)
      expect(played[offset + 3]).not.toBe(played[offset + 4])
    }
  })

  test('ROT T7 signed steps, eligible history, replay, auto and drop use one cursor', () => {
    let draws = 0
    const d = createDirector(null, { ...S30, random: () => { draws++; return .99 } })
    d.setPlaylist(ids, shuffle)
    expect(d.update(0, ZERO_SYNC)?.from).toBe('D')
    d.prev()
    expect(d.update(1, ZERO_SYNC)?.to).toBeNull()
    expect(d.switches()).toBe(0)
    d.next()
    d.next()
    expect(d.update(2, ZERO_SYNC)?.to).toBe('B')
    expect(d.peek()).toBe('A')
    const before = draws
    d.drop()
    expect(d.update(3, ZERO_SYNC)).toEqual({ from: 'B', to: null, mix: 0 })
    expect(d.peek()).toBe('A')
    d.prev()
    d.prev()
    expect(d.update(4, ZERO_SYNC)?.to).toBe('D')
    expect(d.peek()).toBe('C')
    expect(d.update(34, ZERO_SYNC)?.to).toBe('C')
    d.update(37, ZERO_SYNC)
    d.drop()
    expect(d.update(38, ZERO_SYNC)?.from).toBe('B')
    expect(d.peek()).toBe('A')
    expect(draws).toBe(before)
    d.drop()
    expect(d.update(39, ZERO_SYNC)?.from).toBe('A')
    expect(draws).toBeGreaterThan(before)
  })

  test('ROT T8 pending steps survive identical notifications only. Changes and direct takes reset history', () => {
    const d = createDirector(ids, { random: () => .99 })
    d.setPlaylist(ids, shuffle)
    d.next()
    d.setPlaylist([...ids], { ...shuffle })
    expect(d.update(0, ZERO_SYNC)?.to).toBe('D')
    d.next()
    d.setPlaylist([...ids], { ...shuffle, source: 'list:other' })
    expect(d.pending()).toBe(false)
    d.prev()
    expect(d.update(3, ZERO_SYNC)?.from).toBe('D')
    const stale = d.peek()
    d.setPlaylist(ids.filter(id => id !== stale), shuffle)
    expect(d.peek()).not.toBe(stale)
    d.next()
    d.update(4, ZERO_SYNC)
    d.cut('X')
    d.prev()
    expect(d.update(5, ZERO_SYNC)).toEqual({ from: 'X', to: null, mix: 0 })
    d.setPlaylist(ids, ordered)
    expect(d.peek()).toBe('A')
  })

  test.each([['A', 'B'], ['B', 'A']])('ROT T4 if %s becomes unsafe mid-fade only %s survives', (bad, good) => {
    const d = createDirector(ids)
    d.next()
    d.update(1, ZERO_SYNC)
    d.setPlaylist(ids, ordered, [bad])
    expect(d.update(1.2, ZERO_SYNC)).toEqual({ from: good, to: null, mix: 0 })
    d.setPlaylist(ids, ordered, [good])
    expect(d.update(2, ZERO_SYNC)).toBeNull()
    d.next()
    expect(d.update(3, ZERO_SYNC)).toEqual({ from: 'A', to: null, mix: 0 })
  })
})

describe('cut', () => {
  test('shows a scene at once; with no relative slot, next and auto go to the first item', () => {
    const d = createDirector(playlist, S30)
    frames(d, 0, 40) // spectrum since the 30–32 s fade
    d.cut('mine')
    expect({ ...d.update(40.05, ZERO_SYNC) }).toEqual({ from: 'mine', to: null, mix: 0 })
    expect(d.peek()).toBe('tunnel')
    // The autopilot counts 30 s from the cut, not from the last switch (which would fire at 60 s).
    expect(frames(d, 40.1, 70).every((x) => x.from === 'mine' && x.to === null)).toBe(true)
    expect(d.update(70.1, ZERO_SYNC)).toMatchObject({ from: 'mine', to: 'tunnel' })
  })

  test('off the playlist with opts.slot (its place in the list): → and peek go to the scene after it, ← to the one before', () => {
    const d = createDirector(playlist, { slot: (id) => (id === 'mine' ? 2 : undefined) }) // 'mine' stands before particles
    d.update(0, ZERO_SYNC)
    d.cut('mine')
    expect(d.peek()).toBe('particles')
    d.next()
    expect({ ...d.update(0.1, ZERO_SYNC) }).toEqual({ from: 'mine', to: 'particles', mix: 0 })
    d.cut('mine')
    d.prev()
    expect({ ...d.update(0.2, ZERO_SYNC) }).toEqual({ from: 'mine', to: 'spectrum', mix: 0 })
  })

  test('mid-fade it ends the fade; a listed scene becomes the current slot', () => {
    const d = createDirector(playlist)
    d.update(0, ZERO_SYNC)
    d.next()
    d.update(0.1, ZERO_SYNC) // tunnel → spectrum
    d.cut('glitch')
    expect({ ...d.update(0.2, ZERO_SYNC) }).toEqual({ from: 'glitch', to: null, mix: 0 })
    d.next()
    expect({ ...d.update(0.3, ZERO_SYNC) }).toEqual({ from: 'glitch', to: 'tunnel', mix: 0 }) // wraps after glitch
  })
})

describe('the shot length (the top bar\'s ⟳ chip, user 2026-11-21)', () => {
  test('parseAutopilot repairs a stored or typed value; both lengths are kept, whichever the mode', () => {
    expect(parseAutopilot(undefined)).toEqual({ mode: 'bars', bars: 128, seconds: 180, presets: 0 }) // nothing stored: 128 bars
    expect(parseAutopilot({ mode: 'seconds', bars: 32, seconds: 90 })).toEqual({ mode: 'seconds', bars: 32, seconds: 90, presets: 0 })
    expect(parseAutopilot({ mode: 'off', bars: 8, seconds: 600, presets: 16 })).toEqual({ mode: 'off', bars: 8, seconds: 600, presets: 16 })
    expect(parseAutopilot({ mode: 'fast', bars: 24, seconds: '90' })).toEqual({ ...AUTOPILOT, bars: 24 })
    expect([null, 'bars', 128, [1]].map((x) => parseAutopilot(x))).toEqual([AUTOPILOT, AUTOPILOT, AUTOPILOT, AUTOPILOT])
    // seconds: a step of 5 inside 10–600 s; not a number: the default's
    const secs = [3, 12, 47, 48, 599, 1e6, -5, NaN, Infinity].map((seconds) => parseAutopilot({ seconds }).seconds)
    expect(secs).toEqual([10, 10, 45, 50, 600, 600, 10, 180, 180])
  })

  test('LC-T7 validates the typed value before applying the length', () => {
    for (const input of ['0', '1.5', '1e2', '2251799813685248', '', 'hold', '-', '186 ']) {
      expect(readBars(input)).toBeNull()
    }
    expect(readBars('2251799813685247')).toBe(2251799813685247)
    for (const input of [0, 1.5, '1e2', 2 ** 51, '', 'hold']) {
      expect(parseAutopilot({ bars: input }).bars).toBe(AUTOPILOT.bars)
    }
  })

  test.each([128, 186, 256])('LC-T7 schedules exactly %i bars for both the playlist and a Set', (bars) => {
    const due = bars * 240 / 174
    const options = { auto: () => parseAutopilot({ bars: readBars(String(bars)) }) }
    const rotation = createDirector(playlist, options)
    const set = createDirector(playlist, options)
    set.arm([{ scene: playlist[0], bars }, { scene: playlist[1], bars: 'hold' }])
    for (const d of [rotation, set]) {
      d.update(0, ZERO_SYNC)
      expect(d.update(due - 0.01, ZERO_SYNC)!.to).toBeNull()
      if (d === set) expect(set.cue()?.left).toBe(1)
      expect(d.update(due + 0.01, ZERO_SYNC)!.to).toBe(playlist[1])
    }
    expect(set.cue()).toMatchObject({ index: 1, reason: 'timer', left: Infinity })
  })

  test('the default, 128 bars: on the grid on bar line 128; unsure, 128 bars at 174 BPM (≈ 176.6 s)', () => {
    expect(fades(frames(createDirector(playlist), 0, 130, bars(() => 0.9)))).toEqual([[128, 'tunnel', 'spectrum']])
    const due = (128 * 240) / 174
    const s = frames(createDirector(playlist), 0, 180)
    expect(fades(s)).toEqual([[on(due), 'tunnel', 'spectrum']])
    expect(s.find((x) => x.t === on(due))!.mix).toBeCloseTo((on(due) - due) / 2, 9)
  })

  test('seconds: on the clock whatever the tempo; confident, on the bar line after', () => {
    const S = auto({ mode: 'seconds', seconds: 30 })
    expect(fades(frames(createDirector(playlist, S), 0, 31))).toEqual([[30, 'tunnel', 'spectrum']]) // unsure: at 30 s
    const fast = frames(createDirector(playlist, S), 0, 31, bars(() => 0.9, (t) => t + 0.5)) // bar lines at 0.5, 1.5 … s
    expect(fades(fast)).toEqual([[30.5, 'tunnel', 'spectrum']])
    expect(at(fast, 30.5).mix).toBe(0) // on the bar line: faded over its bar, as the bars rule
    const slow = frames(createDirector(playlist, S), 0, 33, bars(() => 0.9, (t) => t / 4)) // 60 BPM: a bar line every 4 s
    expect(fades(slow)).toEqual([[32, 'tunnel', 'spectrum']]) // not bar 16 (64 s): the seconds, then the bar line
  })

  test('off: no timed cut on the grid or the clock; ←/→ and a cut (app.ts: a drop) still switch', () => {
    const d = createDirector(playlist, auto({ mode: 'off' }))
    expect(fades(frames(d, 0, 200, bars(() => 0.9)))).toEqual([]) // past 128 bars at 240 BPM
    expect(d.due()).toBe(Infinity)
    d.next()
    expect(d.update(200.05, ZERO_SYNC)).toMatchObject({ from: 'tunnel', to: 'spectrum' })
    d.cut(d.peek()!)
    expect({ ...d.update(200.1, ZERO_SYNC) }).toEqual({ from: 'particles', to: null, mix: 0 })
    expect(fades(frames(d, 200.15, 820))).toEqual([]) // past 600 s, the longest seconds
  })

  test('a new length applies at once, from the last switch; overdue, it cuts now', () => {
    let a: Autopilot = AUTOPILOT
    const d = createDirector(playlist, { auto: () => a })
    const s = frames(d, 0, 50) // 128 bars at 174 BPM: ≈ 2:57 to go
    a = { ...a, mode: 'seconds', seconds: 60 }
    s.push(...frames(d, 50 + 1 / 60, 75))
    a = { ...a, seconds: 10 } // 15 s into the shot that began at 60 s
    s.push(...frames(d, 75 + 1 / 60, 76))
    expect(fades(s)).toEqual([
      [60, 'tunnel', 'spectrum'],
      [4501 / 60, 'spectrum', 'particles'],
    ])
  })

  test('due(): the bars or seconds to the next timed switch; Infinity held', () => {
    const sure = createDirector(playlist, B16)
    frames(sure, 0, 5.5, bars(() => 0.9))
    expect(sure.due()).toBe(11) // bars 5 to 15: the bar under way counts
    const unsure = createDirector(playlist, B16)
    frames(unsure, 0, 5.5)
    expect(unsure.due()).toBe(13) // 5.5 s ≈ 3.99 bars at 174 BPM: 12.01 left, rounded up
    const secs = createDirector(playlist, S30)
    frames(secs, 0, 12.5)
    expect(secs.due()).toBe(18)
    secs.setHold(true)
    expect(secs.due()).toBe(Infinity)
  })
})

// Fps independence: the shot is a function of time, whatever the frame times. The defaults schedule a switch every
// `every` (s or bars) from 0, fading over `fade`. Frames within 1e-6 of a fade's end are skipped (float noise there).
function scheduled(x: number, every: number, fade: number): Shot | null {
  const k = Math.floor(x / every)
  const phase = x - every * k
  if (Math.abs(phase - fade) < 1e-6) return null
  return k > 0 && phase < fade
    ? { from: playlist[(k - 1) % 4], to: playlist[k % 4], mix: phase / fade }
    : { from: playlist[k % 4], to: null, mix: 0 }
}
let seed = 7
const jittered = [0]
while (jittered.length < 4000) {
  seed = (seed * 16807) % 2147483647 // deterministic
  jittered.push(jittered.at(-1)! + 0.004 + (0.036 * seed) / 2147483647) // 4–40 ms frames
}
const clocks: [string, number[]][] = [
  ...[24, 60, 144].map((fps): [string, number[]] => [`${fps} fps`, Array.from({ length: 100 * fps }, (_, i) => i / fps)]),
  ['jittered 4–40 ms frames', jittered],
]
const at128 = (t: number): Sync => ({ bpm: 128, beat: 1.2 + (t * 128) / 60, bar: 0.3 + (t * 128) / 240, confidence: 0.9 })
const timelines: [string, (t: number) => Sync, (t: number) => Shot | null, typeof S30][] = [
  ['time fallback', () => ZERO_SYNC, (t) => scheduled(t, 30, 2), S30],
  ['bar lines at 128 BPM', at128, (t) => scheduled(at128(t).bar, 16, 1), B16],
]

describe.each(timelines)('fps independence: %s', (_, sync, want, opts) => {
  test.each(clocks)('%s', (_, times) => {
    const d = createDirector(playlist, opts)
    const bad: unknown[] = []
    for (const t of times) {
      const got = { ...d.update(t, sync(t))! }
      const w = want(t)
      if (w && (got.from !== w.from || got.to !== w.to || Math.abs(got.mix - w.mix) > 1e-6)) bad.push({ t, got, w })
    }
    expect(bad.slice(0, 3)).toEqual([])
  })
})

describe('Studio T1 · count a Set from the first heard attack', () => {
  const grid = bars(() => 1)
  const options = { cueBpm: 240, confidentBars: 0 }
  const rows: Cue[] = [{ scene: playlist[1], bars: 2, onDrop: 'next' }, { scene: playlist[0], bars: 4 }]

  test('a moving grid and stale attacks leave the fade running but consume no bars or drops', () => {
    const d = createDirector(playlist, options)
    d.arm(rows, rows, undefined, { waitAfter: 7 })
    d.update(1, grid(1))
    d.jump(rows[1], true)
    expect(d.update(20, grid(20), true, 6.99)).toMatchObject({ from: rows[0].scene, to: null })
    d.arm([...rows])
    d.update(21, grid(80), true)
    expect(d.cueStatus()?.phase).toBe('waiting')
    expect(d.cue()).toMatchObject({ index: 0, at: 0, seconds: 0, left: 2 })
    d.update(22, grid(80.875), true, 8)
    expect(d.cue()).toMatchObject({ index: 0, at: 0, seconds: 0 })
    d.update(22.125, grid(81), false, 8.125)
    expect(d.cue()?.at).toBe(.125)
    d.arm([...rows])
    d.update(23.99, grid(82.865))
    expect(d.cue()).toMatchObject({ index: 0, left: 1 })
    d.update(24, grid(82.875))
    expect(d.cue()).toMatchObject({ index: 1, reason: 'timer' })
  })

  test('manual navigation and Take retain the wait, Stop clears it, relaunch has a new cutoff', () => {
    const d = createDirector(playlist, options)
    d.arm(rows, rows, undefined, { waitAfter: 3 })
    d.update(0, ZERO_SYNC)
    d.next()
    d.update(1, ZERO_SYNC)
    d.update(10, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: 1, at: 0, left: 4 })
    d.prev()
    d.update(11, ZERO_SYNC)
    expect(d.take(rows[1])).toBeNull()
    d.update(12, ZERO_SYNC)
    d.update(20, ZERO_SYNC, false, 4)
    expect(d.cue()).toMatchObject({ index: 1, at: 0 })
    d.update(21, ZERO_SYNC)
    expect(d.cue()?.at).toBe(1)
    d.arm(null)
    expect(d.cueStatus()).toBeNull()
    d.arm(rows, rows, undefined, { waitAfter: 12 })
    d.update(22, ZERO_SYNC, false, 11)
    d.update(25, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: 0, at: 0 })
    d.update(30, ZERO_SYNC, false, 13)
    d.update(31.99, ZERO_SYNC)
    expect(d.cue()?.at).toBeCloseTo(1.99)
    d.update(32, ZERO_SYNC)
    expect(d.cue()?.index).toBe(1)
  })
})

describe('early NEXT in a timed Set', () => {
  const grid = bars(() => 1)
  const options = { cueBpm: 240, confidentBars: 0 }
  const rows: Cue[] = [...playlist, playlist[0]].map(scene => ({ scene, bars: 32 }))
  const score = compositionCue(legacyEyes())
  function start(cues = rows, authored = cues) {
    const d = createDirector(playlist, options)
    d.arm(cues, authored)
    d.update(0, grid(0))
    return d
  }

  test.each([80, 80.25])('at %s keeps row five at bar 128, then resumes authored lengths', time => {
    const saved = structuredClone(rows)
    const d = start()
    for (const t of [32, 64, 79]) d.update(t, grid(t))
    d.next()
    expect(d.update(time, grid(time))?.to).toBe(rows[3].scene)
    expect(d.cue()?.of).toBe(rows[3])
    expect(d.cue()).toMatchObject({ index: 3, reason: 'manual', at: 0, left: 48, effectiveBars: 128 - time })
    d.update(81, grid(81))
    expect(d.cue()).toMatchObject({ at: 81 - time, left: 47 })
    d.update(127.99, grid(127.99))
    expect(d.cue()).toMatchObject({ index: 3, left: 1 })
    d.update(128, grid(128))
    expect(d.cue()).toMatchObject({ index: 4, reason: 'timer', left: 32 })
    d.update(160, grid(160))
    expect(d.cue()).toMatchObject({ index: 0, left: 32 })
    expect(rows).toEqual(saved)
  })

  test('a second NEXT transfers only the remaining time, including during a fade to a repeated scene', () => {
    const d = start()
    for (const t of [32, 64]) d.update(t, grid(t))
    for (const t of [80.25, 96]) {
      d.next()
      d.update(t, grid(t))
    }
    expect(d.cue()).toMatchObject({ index: 4, left: 64 })
    d.next()
    d.update(96.25, grid(96.25))
    expect(d.cue()).toMatchObject({ index: 0, left: 32 }) // no wrap

    const repeated = start(rows.with(2, { ...rows[1], preset: 'B' }))
    repeated.next()
    repeated.update(.25, grid(.25))
    repeated.next()
    expect(repeated.update(.5, grid(.5))?.to).toBeNull()
    expect(repeated.cue()).toMatchObject({ index: 2, at: 0, effectiveBars: 95.5 })
  })

  test.each([false, true])('off-grid first attack, fallback and confidence changes (start synced %s)', synced => {
    const d = createDirector(playlist, options)
    d.arm(rows, rows, undefined, { waitAfter: 0 })
    d.update(0, ZERO_SYNC)
    d.update(.5, synced ? grid(10.5) : ZERO_SYNC, false, .5)
    d.next()
    d.update(16.75, synced ? grid(26.75) : ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: 1, at: 0, left: 48, effectiveBars: 47.75 })
    d.update(17, synced ? ZERO_SYNC : grid(100))
    d.update(64.49, synced ? ZERO_SYNC : grid(147.49))
    expect(d.cue()).toMatchObject({ index: 1, left: 1 })
    d.update(64.5, synced ? ZERO_SYNC : grid(147.5))
    expect(d.cue()).toMatchObject({ index: 2, left: 32 })
  })

  test('without a grid, the deadline uses exact elapsed seconds at the fallback tempo', () => {
    const d = createDirector(playlist, { cueBpm: 120 })
    d.arm(rows)
    for (const t of [0, 64, 128]) d.update(t, ZERO_SYNC)
    d.next()
    d.update(160.5, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: 3, effectiveBars: 47.75, left: 48 })
    d.update(255.99, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: 3, left: 1 })
    d.update(256, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: 4, left: 32 })
  })

  test('only a single forward step between adjacent playable ordinary rows qualifies', () => {
    const hold: Cue = { ...rows[0], bars: 'hold' }
    const pin: Cue = { ...rows[0], time: 0 }
    for (const cues of [rows.with(0, pin), rows.with(1, pin), rows.with(2, pin), rows.with(0, hold),
      rows.with(1, hold), rows.with(0, score), rows.with(1, score), rows.filter((_, i) => i !== 1)]) {
      const d = start(cues, cues.length === rows.length ? cues : rows)
      d.next()
      d.update(1, grid(1))
      expect(d.cue()?.of).toBe(cues[1])
      expect(d.cue()?.effectiveBars).toBeUndefined()
      if (cues[2] === pin) expect(d.cue()?.left).toBe(Infinity)
    }
  })

  test('other commands, a lock, missed deadline and stand-in leave no time to carry', () => {
    const cues = rows.with(0, { ...rows[0], onDrop: 'next' })
    for (const action of ['take', 'jump', 'drop', 'lock', 'late', 'cut', 'double', 'mixed', 'prev']) {
      const d = start(cues)
      if (action === 'take') expect(d.take(cues[1])).toBeNull()
      else if (action === 'jump') d.jump(cues[1])
      else if (action === 'prev') d.prev()
      else if (action !== 'drop') {
        if (action === 'lock') d.setHold(true)
        if (action === 'cut') d.cut(playlist[3])
        if (action === 'double') d.next()
        if (action === 'mixed') {
          d.next()
          d.prev()
        }
        d.next()
      }
      const t = action === 'late' ? 33 : 1
      d.update(t, grid(t), action === 'drop')
      expect(d.cue(), action).toMatchObject({ index: action === 'prev' ? 4 : action === 'double' ? 2 : 1, left: 32 })
    }
  })

  test('a refresh keeps the active visit, replacement, time-code wait, cut and stop clear it', () => {
    for (const action of ['replace', 'pin', 'cut', 'stop']) {
      const d = start()
      d.next()
      d.update(16, grid(16))
      d.arm([...rows])
      expect(d.cue()?.effectiveBars).toBe(48)
      if (action === 'replace') d.arm(rows.with(1, { ...rows[1] }))
      if (action === 'pin') d.arm(rows.with(2, { ...rows[2], time: 100 }))
      if (action === 'cut') d.cut(playlist[2])
      if (action === 'stop') {
        d.arm(null)
        d.arm(rows)
        d.update(17, grid(17))
      }
      expect(d.cue()?.effectiveBars, action).toBeUndefined()
      expect(d.cue()?.left, action).toBe(action === 'pin' ? Infinity : 32)
    }
  })
})

describe('an armed set (setlist.ts)', () => {
  const cues: Cue[] = [{ scene: 'spectrum', bars: 4 }, { scene: 'particles', bars: 4 }, { scene: 'glitch', bars: 'hold' }]
  const sure = bars(() => 1) // sure from bar 2

  test('each cue lasts its bars from the bar line it began on, a hold waits for →, the set wraps, ← steps back', () => {
    const d = createDirector(playlist)
    d.arm(cues)
    const a = frames(d, 0, 6.5, sure)
    expect(d.cue()).toMatchObject({ index: 1, of: cues[1], left: 2, at: 2.5, sure: true, jump: null }) // particles since bar 4: bars 6 and 7 left
    const b = frames(d, 6.5 + 1 / 60, 40, sure)
    expect(fades([...a, ...b])).toEqual([
      [0, 'tunnel', 'spectrum'], // armed: the first cue at once
      [4, 'spectrum', 'particles'],
      [8, 'particles', 'glitch'],
    ])
    expect(d.cue()).toMatchObject({ index: 2, left: Infinity })
    d.next()
    expect({ ...d.update(40.05, sure(40.05)) }).toEqual({ from: 'glitch', to: 'spectrum', mix: 0 })
    d.prev() // mid-fade: the incoming cue becomes current at once
    expect({ ...d.update(40.1, sure(40.1)) }).toEqual({ from: 'spectrum', to: 'glitch', mix: 0 })
    expect(d.cue()!.index).toBe(2)
  })

  test('unsure, a cue lasts its bars at 174 BPM (cueBpm), the fades on time', () => {
    const d = createDirector(playlist)
    d.arm(cues)
    const secs = (4 * 240) / 174 // 4 bars ≈ 5.52 s
    const a = frames(d, 0, 3)
    expect(d.cue()).toMatchObject({ index: 0, of: cues[0], left: 2, at: expect.closeTo(2.175), sure: false, jump: null }) // 3 s = 2.2 bars at 174: bars 3 and 4 left
    const s = [...a, ...frames(d, 3 + 1 / 60, 60)]
    expect(fades(s)).toEqual([
      [0, 'tunnel', 'spectrum'],
      [on(secs), 'spectrum', 'particles'],
      [on(2 * secs), 'particles', 'glitch'],
    ])
    expect(s.at(-1)).toMatchObject({ from: 'glitch', to: null })
  })

  test('a jump fades on the next bar line (the lock does not stop it); to the cue on stage: none; a step drops it', () => {
    const d = createDirector(playlist)
    d.arm(cues)
    const s = frames(d, 0, 2.5, sure)
    d.setHold(true)
    d.jump(cues[2])
    expect(d.cue()).toMatchObject({ index: 0, jump: cues[2] })
    s.push(...frames(d, 2.5 + 1 / 60, 3.5, sure))
    expect(d.cue()).toMatchObject({ index: 2, at: 0.5, jump: null })
    d.jump(cues[2])
    s.push(...frames(d, 3.5 + 1 / 60, 5.5, sure))
    d.jump(cues[1])
    d.next()
    s.push(...frames(d, 5.5 + 1 / 60, 7.5, sure))
    expect(fades(s)).toEqual([
      [0, 'tunnel', 'spectrum'],
      [3, 'spectrum', 'glitch'], // bar line 3, not the cue's end (bar 4)
      [331 / 60, 'glitch', 'spectrum'], // the step: at once (wrapped), the jump dropped; the jump to glitch on stage: none
    ])
    expect(d.cue()).toMatchObject({ index: 0, jump: null })

    const u = createDirector(playlist) // unsure: on the cue's bars at cueBpm from the switch
    u.arm(cues)
    const a = frames(u, 0, 2) // 1.45 bars
    u.jump(cues[1])
    expect(fades([...a, ...frames(u, 2 + 1 / 60, 4)])).toEqual([
      [0, 'tunnel', 'spectrum'],
      [Math.ceil(((2 * 240) / 174) * 60) / 60, 'spectrum', 'particles'], // the first frame past bar 2
    ])
  })

  test('a time-code cue: the cue before holds past its bars until the time starts it at once (jump now)', () => {
    const timed: Cue[] = [{ scene: 'spectrum', bars: 2 }, { scene: 'particles', bars: 2, time: 30 }, { scene: 'glitch', bars: 2 }]
    const d = createDirector(playlist)
    d.arm(timed)
    const s = frames(d, 0, 6.5, sure)
    expect(d.cue()).toMatchObject({ index: 0, left: Infinity }) // its 2 bars are over: it waits for particles' time
    d.jump(timed[1], true) // app.ts: the file crossed 0:30
    s.push(...frames(d, 6.5 + 1 / 60, 9.5, sure))
    expect(fades(s)).toEqual([
      [0, 'tunnel', 'spectrum'],
      [391 / 60, 'spectrum', 'particles'], // at once, not on bar line 7
      [8, 'particles', 'glitch'], // its 2 bars from bar line 6
    ])
  })

  test('the playlist waits for the disarm; an edit keeps the cue on stage; a cut stands in for it', () => {
    const d = createDirector(playlist, B16)
    frames(d, 0, 2.5, sure)
    d.arm(cues)
    frames(d, 2.5 + 1 / 60, 6.5, sure) // spectrum from bar 2, particles from bar 6
    d.setPlaylist(['glitch', 'tunnel']) // the library changed meanwhile
    const edited = [cues[1], { ...cues[0], bars: 8 }] // particles moved first, spectrum now 8 bars, the hold deleted
    d.arm(edited)
    expect(d.cue()).toMatchObject({ index: 0, of: cues[1] })
    expect(d.peek()).toBe('spectrum')
    d.cut('glitch') // a pick in L: it plays in particles' place, counted afresh
    const s = frames(d, 6.5 + 1 / 60, 20.5, sure)
    expect(fades(s)).toEqual([
      [10, 'glitch', 'spectrum'], // particles' 4 bars from the cut's bar 6, then the next cue
      [18, 'spectrum', 'particles'], // its 8 bars, then the set wraps
    ])
    d.arm(null) // disarmed: the playlist set meanwhile, the scene on stage playing on, the autopilot on
    expect(d.cue()).toBeNull()
    expect(d.peek()).toBe('glitch')
    expect(fades(frames(d, 20.5 + 1 / 60, 40, sure))).toEqual([[34, 'particles', 'glitch']]) // 16 bars from bar 18
  })

  test('the shot length leaves it alone: its cues keep their own bars, a hold its hold; due() is Infinity', () => {
    for (const a of [auto({ mode: 'off' }), auto({ mode: 'seconds', seconds: 10 }), auto({ bars: 8 })]) {
      const d = createDirector(playlist, a)
      d.arm(cues)
      expect(fades(frames(d, 0, 40, sure))).toEqual([
        [0, 'tunnel', 'spectrum'],
        [4, 'spectrum', 'particles'],
        [8, 'particles', 'glitch'], // then the hold: no cut 10 s or 8 bars on
      ])
      expect(d.due()).toBe(Infinity)
    }
  })

  // C5 (skeptic): a switch to the scene on stage starts no fade, which would draw its one cached Live twice a frame
  const abb: Cue[] = [{ scene: 'spectrum', bars: 4 }, { scene: 'particles', bars: 4 }, { scene: 'particles', bars: 4 }]

  test('C5a cues [A, A]: no fade at the bar line; cue 2 on stage, its bars counted from that bar line', () => {
    const aa: Cue[] = [{ scene: 'spectrum', bars: 4 }, { scene: 'spectrum', bars: 2, preset: 'b' }]
    const d = createDirector(playlist)
    d.arm(aa)
    const s = frames(d, 0, 5.95, sure)
    expect(at(s, 4)).toMatchObject({ from: 'spectrum', to: null, mix: 0 })
    expect(d.cue()).toMatchObject({ index: 1, of: aa[1], left: 1 }) // bar 5.95: its 2 bars from bar line 4
    expect(d.switches()).toBe(2) // the arm's and bar 4's: app.ts puts cue 2's preset on all the same
    s.push(...frames(d, 5.95 + 1 / 60, 6.5, sure))
    expect(d.cue()).toMatchObject({ index: 0, of: aa[0] }) // bar line 6: the set wraps, again with no fade
    expect(fades(s)).toEqual([[0, 'tunnel', 'spectrum']])
  })

  test('C5b cues [A, B]: the fade starts as today', () => {
    const d = createDirector(playlist)
    d.arm(abb.slice(0, 2))
    expect(at(frames(d, 0, 4, sure), 4)).toMatchObject({ from: 'spectrum', to: 'particles', mix: 0 })
  })

  test('C5c mid-fade A → B, a cue back to A: it fades B → A', () => {
    const d = createDirector(playlist)
    d.arm(abb)
    frames(d, 0, 4.5, sure) // spectrum → particles since bar line 4
    d.prev()
    expect({ ...d.update(4.55, sure(4.55)) }).toEqual({ from: 'particles', to: 'spectrum', mix: 0 })
  })

  test('C5d mid-fade A → B, a cue to B: B on stage at once, no fade', () => {
    const d = createDirector(playlist)
    d.arm(abb)
    frames(d, 0, 4.5, sure)
    d.next()
    expect({ ...d.update(4.55, sure(4.55)) }).toEqual({ from: 'particles', to: null, mix: 0 })
    expect(d.cue()).toMatchObject({ index: 2, of: abb[2] })
  })
})

describe('phrase (dsp_phrase_grid_2026-12-13): the drop anchor (R2) and the intro hold (Rec 4)', () => {
  const BAR = 240 / 174 // s: a bar while unsure (cueBpm)

  test('R2, unsure: cut(id, at) counts the shot from `at` (the drop\'s kick), not from the cut frame', () => {
    const d = createDirector(playlist, B16)
    frames(d, 0, 10.6)
    d.cut(d.peek()!, 10) // the confirmed cut, 0.6 s after its kick
    expect(fades(frames(d, 10.6 + 1 / 60, 40))).toEqual([[on(10 + 16 * BAR), 'spectrum', 'particles']])
    const late = createDirector(playlist, B16) // no `at`: from the cut's next frame, as before
    frames(late, 0, 10.6)
    late.cut(late.peek()!)
    expect(fades(frames(late, 10.6 + 1 / 60, 40))).toEqual([[on(10.6 + 1 / 60 + 16 * BAR), 'spectrum', 'particles']])
  })

  test('R2, sure: the shot counts from the bar line nearest `at`, a cut more than a bar after its kick too', () => {
    const d = createDirector(playlist, B16)
    frames(d, 0, 5.3, bars(() => 0.9)) // 1 bar a second, sure from bar 2
    d.cut(d.peek()!, 3.97) // its kick 30 ms before bar line 4, the cut 1.3 bars on
    expect(fades(frames(d, 5.35, 30, bars(() => 0.9)))).toEqual([[20, 'spectrum', 'particles']]) // not 21
  })

  test('the intro (no drop within 48 bars): no timed switch for 48 bars at cueBpm from intro(at), then one on time', () => {
    const d = createDirector(playlist, B16)
    d.update(0, ZERO_SYNC)
    d.intro(0.5) // the first loud frame
    const end = 0.5 + 48 * BAR
    const s = frames(d, 1 / 60, 10)
    expect(d.due()).toBe(42) // the ⟳ chip: the hold's bars left, (end − 10 s) / BAR = 41.1
    s.push(...frames(d, 10 + 1 / 60, 100))
    expect(fades(s)).toEqual([
      [on(end), 'tunnel', 'spectrum'],
      [on(end + 16 * BAR), 'spectrum', 'particles'],
    ])
    const sure = createDirector(playlist, B16) // a sure grid waits too: its bar phase is a guess before the first drop
    sure.update(0, ZERO_SYNC)
    sure.intro(0.5)
    expect(fades(frames(sure, 1 / 60, 67, bars(() => 0.9)))).toEqual([[on(end), 'tunnel', 'spectrum']])
  })

  test('drop(at): a fade begun within the last bar lands on its incoming scene (one change on the drop); else cut(peek(), at)', () => {
    const d = createDirector(playlist, B16)
    frames(d, 0, 22.5) // the 16-bar fade tunnel → spectrum began on time at 16 bars, ≈ 22.07 s
    d.drop(22.1) // its kick on that line, the cut 0.6 bar on
    expect({ ...d.update(22.55, ZERO_SYNC) }).toEqual({ from: 'spectrum', to: null, mix: 0 }) // not particles
    expect(fades(frames(d, 22.6, 46))).toEqual([[on(22.1 + 16 * BAR), 'spectrum', 'particles']]) // counted from the kick
    const late = createDirector(playlist, B16)
    frames(late, 0, 23.6) // the fade began 1.5 s (more than a bar) ago and still runs
    late.drop()
    expect({ ...late.update(23.65, ZERO_SYNC) }).toEqual({ from: 'particles', to: null, mix: 0 }) // peek(), as before
  })

  test('the first drop ends the intro: its cut, the shots counted from its kick', () => {
    const d = createDirector(playlist, B16)
    d.update(0, ZERO_SYNC)
    d.intro(0)
    expect(fades(frames(d, 1 / 60, 30))).toEqual([])
    d.cut(d.peek()!, 29.7)
    expect({ ...d.update(30 + 1 / 60, ZERO_SYNC) }).toEqual({ from: 'spectrum', to: null, mix: 0 })
    expect(fades(frames(d, 30.05, 60))).toEqual([[on(29.7 + 16 * BAR), 'spectrum', 'particles']])
  })

  test('intro(null) (a seek) ends the hold; off makes no switch at its end; the lock still holds', () => {
    const d = createDirector(playlist, B16)
    d.update(0, ZERO_SYNC)
    d.intro(0)
    frames(d, 1 / 60, 30)
    d.intro(null)
    expect(d.update(30 + 1 / 60, ZERO_SYNC)).toMatchObject({ from: 'tunnel', to: 'spectrum' }) // overdue since 22 s
    const off = createDirector(playlist, auto({ mode: 'off' }))
    off.update(0, ZERO_SYNC)
    off.intro(0)
    expect(fades(frames(off, 1 / 60, 100))).toEqual([])
    expect(off.due()).toBe(Infinity)
    const held = createDirector(playlist, B16)
    held.update(0, ZERO_SYNC)
    held.intro(0)
    held.setHold(true)
    expect(fades(frames(held, 1 / 60, 100))).toEqual([])
  })
})

describe('createIntro: the intro hold begins on the first loud frame of a start (Rec 4)', () => {
  const FILE = { kind: 'file', name: 'a.flac' } as const
  const DEV = { kind: 'device', id: 'usb' } as const
  /** Frames i / 60 from t0 to t1 s at level `rms(t)`; the times the hold began. */
  function starts(g: ReturnType<typeof createIntro>, src: { kind: 'file'; name: string } | typeof DEV | null, rms: (t: number) => number, t0: number, t1: number) {
    const out: number[] = []
    for (let i = Math.round(t0 * 60); i <= Math.round(t1 * 60); i++) if (g.frame(src, rms(i / 60), 1 / 60)) out.push(i / 60)
    return out
  }

  test('a file played from its start: on its first frame above −20 dBFS, once (a quiet lead-in waits)', () => {
    const g = createIntro()
    expect(starts(g, FILE, (t) => (t < 0.3 ? 0 : t < 2 ? 0.03 : 0.2), 0, 120)).toEqual([2])
  })

  test('line-in joined mid-track (loud from its first frame, silence before Start): never', () => {
    const g = createIntro()
    expect(starts(g, null, () => 0, 0, 30)).toEqual([]) // no source yet: the page before Start
    expect(starts(g, DEV, (t) => (t < 30.4 ? 0 : 0.2), 30, 300)).toEqual([]) // 0.4 s of a starting stream, then music
  })

  test('line-in: the first loud frame after ≥ 1 s at or under −60 dBFS (the set starts), again after the next pause', () => {
    const g = createIntro()
    expect(starts(g, DEV, (t) => (t < 1.5 ? 0 : t < 100 ? 0.2 : t < 103 ? 0.0005 : 0.2), 0, 200)).toEqual([1.5, 103])
  })

  test('a seek disarms a file (no longer from its start); a new file arms again', () => {
    const g = createIntro()
    starts(g, FILE, () => 0, 0, 1)
    g.seek()
    expect(starts(g, FILE, () => 0.2, 1, 60)).toEqual([])
    expect(starts(g, { kind: 'file', name: 'b.flac' }, (t) => (t < 61 ? 0 : 0.2), 60, 70)).toEqual([61])
  })
})

describe('the preset autopilot (user 2026-12-16): the scene\'s presets step on phrase lines between cuts', () => {
  const BAR = 240 / 174 // s: a bar while unsure (cueBpm)
  const sure = bars(() => 0.9) // 1 bar a second, sure from bar 2
  /** A director with the preset autopilot set by `a` (the scene autopilot off unless `a` names it) over a scene with
   *  `count` presets; `steps` collects each step's frame time. `a` is read on every update: a test may change it. */
  function pilot(a: Partial<Autopilot>, count = 3, more: Partial<DirectorOpts> = {}) {
    const steps: number[] = []
    let now = 0
    const d = createDirector(playlist, { auto: () => ({ ...AUTOPILOT, mode: 'off', ...a }), presetCount: () => count, stepPreset: () => steps.push(now), ...more })
    const run = (t0: number, t1: number, sync: (t: number) => Sync = () => ZERO_SYNC) => frames(d, t0, t1, (t) => ((now = t), sync(t)))
    return { d, steps, run }
  }

  test('off by default: stored as 0, repaired to 0, 8 or 16; a director left at the default never steps', () => {
    expect(AUTOPILOT.presets).toBe(0)
    expect([8, 16, 0, 4, 32, '8', null, NaN].map((presets) => parseAutopilot({ presets }).presets)).toEqual([8, 16, 0, 0, 0, 0, 0, 0])
    const steps: number[] = []
    frames(createDirector(playlist, { presetCount: () => 3, stepPreset: () => steps.push(1) }), 0, 300, sure)
    expect(steps).toEqual([])
  })

  test('on the phrase lines: every 8 (or 16) bars of the shot, on the bar line while sure, at cueBpm while unsure', () => {
    const p8 = pilot({ presets: 8 })
    p8.run(0, 40.5, sure)
    expect(p8.steps).toEqual([8, 16, 24, 32, 40])
    const p16 = pilot({ presets: 16 })
    p16.run(0, 40.5, sure)
    expect(p16.steps).toEqual([16, 32])
    const unsure = pilot({ presets: 8 })
    unsure.run(0, 25)
    expect(unsure.steps).toEqual([on(8 * BAR), on(16 * BAR)])
  })

  test('a scene cut or switch counts again from its start: the first step 8 bars after it', () => {
    const c = pilot({ presets: 8 })
    c.run(0, 8.5, sure)
    c.d.handPreset() // a count from line 8 ends with the shot too
    c.run(8.55, 10.5, sure)
    c.d.cut(c.d.peek()!, 10) // a drop's cut, its kick on bar line 10
    c.run(10.55, 30, sure)
    expect(c.steps).toEqual([8, 18, 26])
    const s = pilot({ presets: 8, mode: 'bars', bars: 16 }) // the scene autopilot's switches on 16 and 32 restart it
    s.run(0, 45, sure)
    expect(s.steps).toEqual([8, 24, 40])
  })

  test('a step within a bar of the next timed switch gives way to it (bars and seconds)', () => {
    const b = pilot({ presets: 8, mode: 'bars', bars: 16 })
    b.run(0, 7.5, sure)
    b.d.handPreset() // the count from bar line 7: its line 15 is a bar before the switch on 16
    b.run(7.55, 30, sure)
    expect(b.steps).toEqual([24])
    const s = pilot({ presets: 8, mode: 'seconds', seconds: 23 }) // unsure: due at 8 and 16 bars at cueBpm (≈ 11.0, 22.1 s)
    s.run(0, 30)
    expect(s.steps).toEqual([on(8 * BAR)]) // 22.1 s is less than a bar (1.38 s) before the switch at 23 s
  })

  test('a step within a bar after a fired drop gives way to it, cut or not', () => {
    const d = pilot({ presets: 8 })
    d.run(0, 7.5, sure)
    d.d.fired(7.4) // no cut (unconfirmed, a hold, an armed set): its flash keeps the bar
    d.run(7.55, 17, sure)
    expect(d.steps).toEqual([16])
    const early = pilot({ presets: 8 })
    early.run(0, 6.8, sure)
    early.d.fired(6.8) // 1.2 bars before the line
    early.run(6.85, 9, sure)
    expect(early.steps).toEqual([8])
  })

  test('none in a fade, the intro hold or a hold (Space, the E panel, an editor); the count runs on through them', () => {
    const f = pilot({ presets: 8 }, 3, { barsTransition: 12 }) // a 12-bar fade from bar line 4 covers its line 12
    f.run(0, 4.5, sure)
    f.d.next()
    f.run(4.55, 30, sure)
    expect(f.steps).toEqual([20, 28])
    const i = pilot({ presets: 8, mode: 'bars' }) // the intro: 48 bars at cueBpm (≈ 66.2 s), then the timed switch on line 66
    i.run(0, 0, sure)
    i.d.intro(0)
    i.run(1 / 60, 81, sure)
    expect(i.steps).toEqual([74])
    const off = pilot({ presets: 8 }) // the scene autopilot off: no switch ends the hold, its time does
    off.run(0, 0, sure)
    off.d.intro(0)
    off.run(1 / 60, 81, sure)
    expect(off.steps).toEqual([72, 80])
    const h = pilot({ presets: 8 })
    h.d.setHold(true)
    h.run(0, 30, sure)
    h.d.setHold(false)
    h.run(30.05, 41, sure)
    expect(h.steps).toEqual([32, 40])
  })

  test('a hand ↑/↓ restarts the count from its bar line (unsure: from its time)', () => {
    const s = pilot({ presets: 8 })
    s.run(0, 5.5, sure)
    s.d.handPreset()
    s.run(5.55, 22, sure)
    expect(s.steps).toEqual([13, 21])
    const u = pilot({ presets: 8 })
    u.run(0, 3)
    u.d.handPreset()
    u.run(3 + 1 / 60, 15)
    expect(u.steps).toEqual([on(3 + 8 * BAR)])
  })

  test('a scene with 0 or 1 presets never steps', () => {
    for (const count of [0, 1]) {
      const p = pilot({ presets: 8 }, count)
      p.run(0, 40, sure)
      expect(p.steps).toEqual([])
    }
  })

  test('turned on, or 8 → 16, mid-shot: the next phrase line of the new length, never at once', () => {
    const a: Partial<Autopilot> = { presets: 0 }
    const p = pilot(a)
    p.run(0, 20.5, sure)
    a.presets = 8
    p.run(20.55, 33, sure)
    a.presets = 16
    p.run(33.05, 49, sure)
    expect(p.steps).toEqual([24, 32, 48])
  })
})

describe('Set drop playback', () => {
  const bar = 240 / 174
  const rows: Cue[] = [
    { scene: 'tunnel', bars: 2, onDrop: { cueId: 'hit' } },
    { scene: 'tunnel', bars: 'hold', onDrop: 'next' },
    { scene: 'tunnel', bars: 'hold', id: 'hit', onDrop: 'next', preset: 'missing' },
  ]
  const grid = bars(() => 1)

  test('T3,T5 outgoing frame table, hold, wrap and replay', () => {
    const d = createDirector(playlist)
    d.arm(rows.with(2, { ...rows[2], analysis: false }))
    // Director receives eligibility only. App samples fired && outgoingAnalysis before the switch.
    for (const [t, frame, edge, count, index, reason] of [
      [0, 'arm', true, 1, 0, 'arm'],
      [.1, 'mixed return', false, 1, 0, 'arm'],
      [.2, 'F muted visual source, eligible fire', true, 2, 2, 'drop'],
      [.3, 'F+1 destination Analysis Off', false, 2, 2, 'drop'],
      [.4, 'held decay', false, 2, 2, 'drop'],
      [.7, 'confirmed', false, 2, 2, 'drop'],
      [22, 'fire while Analysis Off', false, 2, 2, 'drop'],
      [44, 'analysis restored, fresh fire', true, 3, 0, 'drop'],
    ] as const) {
      d.update(t, ZERO_SYNC, edge)
      expect(d.switches(), frame).toBe(count)
      expect(d.cue(), frame).toMatchObject({ index, reason })
    }
    expect(d.cue()).toMatchObject({ at: 0, left: 2 })
    d.next()
    d.update(45, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 1, reason: 'manual', at: 0 })
    d.arm(null)
    d.update(46, ZERO_SYNC, true)
    expect(d.cue()).toBeNull()
    d.arm(rows)
    d.update(47, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 0, reason: 'arm', at: 0 })
    expect(d.switches()).toBe(5)
  })

  test('T5 a destination can turn analysis off without mutating the outgoing source snapshot', () => {
    const settings = createSettings({ getItem: () => null, setItem: () => {} })
    const d = createDirector(playlist)
    d.arm(rows.with(2, { ...rows[2], analysis: false }))
    d.update(0, ZERO_SYNC)
    const st = settings.get()
    d.update(1, ZERO_SYNC, st.analyser !== 'off')
    expect(d.cue()?.of.analysis).toBe(false)
    settings.patch(toggleAnalysis(st))
    expect(gain({ drop: 1 }, st).drop).toBe(1)
    expect(gain({ drop: 1 }, settings.get()).drop).toBe(0)
    d.update(2, ZERO_SYNC, settings.get().analyser !== 'off')
    expect(d.switches()).toBe(2)
  })

  test('T3 a fire wins on both clocks and resets both, one-row Next still enters', () => {
    for (const sure of [true, false]) {
      const d = createDirector(playlist, { confidentBars: 0 })
      d.arm(rows)
      d.update(0, grid(0))
      d.update(2 * bar, sure ? grid(2) : bars(() => 0)(2), true)
      expect(d.cue()).toMatchObject({ index: 2, reason: 'drop', at: 0 })
      d.update(2.5 * bar, sure ? ZERO_SYNC : grid(2.5))
      expect(d.cue()!.at).toBeCloseTo(.5)
    }
    const d = createDirector(playlist)
    d.arm([rows[1]])
    d.update(0, ZERO_SYNC)
    d.update(8, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 0, reason: 'drop', at: 0 })
    expect(d.switches()).toBe(2)
  })

  test('T3 lock, transition and jumps reserve the frame, including a seek and a manual override', () => {
    const d = createDirector(playlist, { confidentBars: 0 })
    const timed = rows.with(0, { ...rows[0], scene: 'spectrum' }).with(1, { ...rows[1], time: 20 })
    d.arm(timed)
    d.update(0, grid(0))
    d.update(3, grid(3), true)
    expect(d.cue()).toMatchObject({ index: 0, left: Infinity, reason: 'arm' })
    d.jump(timed[1], true)
    d.update(3.2, grid(3.2), true)
    expect(d.cue()).toMatchObject({ index: 1, reason: 'timecode' })
    d.update(3.5, grid(3.5), true) // fading
    d.update(5, grid(5))
    d.setHold(true)
    d.update(6, grid(6), true)
    d.setHold(false)
    d.update(6.1, grid(6.1))
    expect(d.switches()).toBe(2)
    d.jump(timed[0])
    d.update(6.5, grid(6.5), true)
    expect(d.cue()).toMatchObject({ index: 1, jump: timed[0] })
    d.update(7, grid(7), true)
    expect(d.cue()).toMatchObject({ index: 0, reason: 'jump' })
    d.jump(timed[2], true)
    d.next()
    d.update(8, grid(8), true)
    expect(d.cue()).toMatchObject({ index: 1, reason: 'manual', jump: null })
    expect(d.switches()).toBe(4)
  })

  test('T2,T4 unavailable #3 blocks only its action. A returning target needs a fresh edge', () => {
    const d = createDirector(playlist)
    const mixed = [...rows, { scene: 'tunnel', bars: 8 }]
    const playable = [mixed[0], mixed[1], mixed[3]]
    d.arm(playable, mixed)
    d.update(0, ZERO_SYNC)
    d.update(1, ZERO_SYNC, true)
    expect(d.switches()).toBe(1)
    d.update(2 * bar, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 1, reason: 'timer', at: 0 })
    d.next()
    d.update(3, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 2, authoredIndex: 3, authoredCount: 4, reason: 'manual' })
    d.next()
    d.update(4, ZERO_SYNC)
    d.arm(mixed, mixed)
    d.update(5, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 0, reason: 'manual' })
    d.update(6, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 2, reason: 'drop' })
    const ii = rows.map((c) => ({ ...c, scene: 'builtin:slit-vision-ii' }))
    d.arm([], ii)
    expect(d.cue()).toBeNull()
    d.arm(ii)
    d.update(7, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: 0, reason: 'arm' })
  })

  test('LC-T12 describes skipped authored rows, an unavailable explicit drop, timecode priority and a sole restart', () => {
    const d = createDirector(playlist)
    const authored: Cue[] = [
      { scene: playlist[0], bars: 2, onDrop: { cueId: 'B' } },
      { scene: 'missing', bars: 2, id: 'B' },
      { scene: playlist[0], bars: 2, time: 40 },
    ]
    d.arm([authored[0], authored[2]], authored)
    d.update(0, ZERO_SYNC)
    d.setHold(true)
    expect(d.cueStatus()).toMatchObject({
      phase: 'timecode', skipped: [1], drop: 'unavailable', next: { row: 2, restart: false }, timecode: { row: 2, of: { time: 40 } },
    })
    d.jump(authored[2])
    expect(d.cueStatus()).toMatchObject({ phase: 'queued', queued: { row: 2 } })
    d.arm(null)
    d.arm([{ ...authored[0], onDrop: 'next' }])
    d.update(1, ZERO_SYNC)
    expect(d.cueStatus()).toMatchObject({ phase: 'hold', next: { row: 0, restart: true }, drop: { row: 0, restart: true } })
  })

  test('T4 no-op notifications allow a fire, reordering and editing even skipped rows veto once without resetting clocks', () => {
    const d = createDirector(playlist)
    d.arm(rows)
    d.update(0, ZERO_SYNC)
    d.arm(rows.with(0, { onDrop: rows[0].onDrop, bars: 2, scene: 'tunnel' }))
    d.update(1, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 2, reason: 'drop' })
    const reordered = [rows[2], rows[0], rows[1]]
    d.arm(reordered)
    d.arm(reordered)
    d.update(2, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 0, at: expect.closeTo(1 / bar) })
    const skipped = { scene: 'gone', bars: 8 }
    d.arm(reordered, [...reordered, skipped])
    d.update(3, ZERO_SYNC)
    d.arm(reordered, [...reordered, { ...skipped, bars: 4 }])
    d.update(4, ZERO_SYNC, true)
    expect(d.switches()).toBe(2)
    d.update(5, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ index: 1, reason: 'drop', at: 0 })
  })

  test.each(['tunnel', 'spectrum'])('T4 cut to %s suspends visuals through replacement and deletion until actual entry', (id) => {
    const d = createDirector(playlist)
    const cues = [rows[1], { ...rows[1], scene: 'particles' }, rows[2]]
    d.arm(cues)
    d.update(0, ZERO_SYNC)
    d.cut(id)
    d.update(1, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ suspended: true, index: 0 })
    expect(d.peek()).toBe('particles')
    d.arm(cues.with(0, { ...rows[1], mask: 'Off' }))
    d.update(2, ZERO_SYNC, true)
    expect(d.cue()!.suspended).toBe(true)
    d.arm(cues.slice(1))
    d.update(3, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ suspended: true, index: 0 })
    expect(d.switches()).toBe(1)
    expect(d.peek()).toBe('particles') // after deletion, away lands on the replacement
    d.next()
    d.update(4, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ suspended: false, index: 0, reason: 'manual' })
    d.cut(id)
    d.update(5, ZERO_SYNC)
    d.update(6, ZERO_SYNC, true)
    expect(d.cue()).toMatchObject({ suspended: false, index: 1, reason: 'drop' })
    d.cut(id)
    d.arm(null)
    expect(d.cue()).toBeNull()
    d.arm(cues)
    expect(d.cue()!.suspended).toBe(false)
  })

  test('authored looks suspend preset cycling, legacy and disarm preserve it', () => {
    let steps = 0
    const d = createDirector(playlist, { ...auto({ presets: 8 }), presetCount: () => 2, stepPreset: () => steps++ })
    d.arm([rows[1]])
    d.update(0, grid(0))
    d.update(8, grid(8))
    expect(steps).toBe(0)
    d.arm([{ scene: 'tunnel', bars: 'hold' }])
    d.update(16, grid(16))
    expect(steps).toBe(1)
    d.arm(null)
    d.update(24, grid(24))
    expect(steps).toBe(2)
  })
})

describe('LC-T8/11 exact manual CUE', () => {
  const grid = (bar: number): Sync => ({ bpm: 120, beat: 4 * bar, bar, confidence: 1 })
  const rows: Cue[] = [{ scene: playlist[0], bars: 186 }, { scene: playlist[1], bars: 'hold' }]

  test('185.75 of 186 bars leaves four whole beats despite an overdue fallback clock', () => {
    const d = createDirector(playlist)
    d.arm(rows)
    d.update(0, grid(100))
    d.update(371.5, grid(285.75))
    expect(d.cue()).toMatchObject({ at: 185.75, sure: true })
    d.rebase(371.5, 285.75, false)
    expect(d.cue()).toMatchObject({ at: 185, sure: true, left: 1 })
    for (let i = 0; i < 4; i++) {
      d.update(371.5 + i / 2, grid(i / 4))
      expect(d.switches()).toBe(1)
    }
    d.update(373.5, grid(1))
    expect(d.switches()).toBe(2)
    expect(d.cue()).toMatchObject({ index: 1, reason: 'timer' })
  })

  test('queued jumps respect the new line, a file crossing still wins immediately, and a fade does not rewind', () => {
    const d = createDirector(playlist)
    d.arm(rows)
    d.update(0, grid(0))
    d.update(5.5, grid(2.75))
    d.setHold(true)
    d.jump(rows[1])
    d.rebase(5.5, 2.75, true)
    d.update(7.4, grid(0.95))
    expect(d.switches()).toBe(1)
    expect(d.update(8, grid(1.25))!.mix).toBe(0.25)
    d.rebase(8, 1.25, false)
    expect(d.update(8.5, grid(0.25))!.mix).toBe(0.5)
    expect(d.cue()).toMatchObject({ index: 1, left: Infinity })
    d.jump(rows[0], true)
    d.rebase(8.5, 0.25, false)
    d.update(8.5, grid(0))
    expect(d.cue()).toMatchObject({ index: 0, reason: 'timecode' })
    expect(d.switches()).toBe(3)
  })

  test('a late grid translates elapsed fallback bars without replaying crossings', () => {
    const d = createDirector(playlist)
    d.arm(rows)
    d.update(0, ZERO_SYNC)
    d.rebase(1, 0, false)
    d.update(2, ZERO_SYNC)
    d.update(3, grid(200))
    d.jump(rows[1])
    d.update(4, grid(202.1))
    expect(d.cue()?.at).toBeCloseTo(3 * 174 / 240)
    expect(d.cue()).toMatchObject({ index: 0, sure: true })
    d.update(4.1, ZERO_SYNC)
    expect(d.cue()?.at).toBeCloseTo(3 * 174 / 240)
    expect(d.switches()).toBe(1)
  })

  test('preserves both the preset time remaining and an independent seconds timer', () => {
    let presets = 0
    const d = createDirector(playlist, { ...auto({ mode: 'seconds', seconds: 30, presets: 8 }),
      presetCount: () => 2, stepPreset: () => presets++ })
    d.update(0, grid(0))
    d.update(15.5, grid(7.75))
    d.rebase(15.5, 7.75, false)
    d.update(15.9, grid(0.2))
    expect(presets).toBe(0)
    d.update(16, grid(0.25))
    expect(presets).toBe(1)
    expect(d.due()).toBe(14)
    d.update(29.5, grid(7))
    expect(d.switches()).toBe(0)
    d.update(31.5, grid(8))
    expect(d.switches()).toBe(1)
  })
})

describe('Studio T10 command order', () => {
  const rows: Cue[] = [
    { scene: 'tunnel', bars: 2, onDrop: 'next' },
    { scene: 'spectrum', bars: 'hold' },
    { scene: 'tunnel', bars: 'hold' },
  ]
  function started() {
    const d = createDirector(playlist, { cueBpm: 240 })
    d.arm(rows)
    d.update(0, ZERO_SYNC)
    return d
  }

  test('Stop cancels a pending step, but a new step after Stop advances the playlist', () => {
    const d = started()
    d.next()
    d.arm(null)
    expect(d.update(.1, ZERO_SYNC)!.to).toBeNull()
    expect(d.switches()).toBe(1)
    d.next()
    expect(d.update(.2, ZERO_SYNC)!.to).toBe('spectrum')
    expect(d.switches()).toBe(2)
  })

  test('a replaced target cannot reclaim a pending jump by returning before the next frame', () => {
    const d = started()
    d.jump(rows[1])
    d.arm(rows.with(1, { ...rows[1] }))
    d.arm(rows)
    d.update(1, ZERO_SYNC)
    expect(d.switches()).toBe(1)
  })

  test('Take uses exact identity, wins the crossing, drop and timer once, and can restart a suspended row', () => {
    const d = createDirector(playlist, { cueBpm: 240 })
    expect(d.take(rows[2])).toBe('missing')
    d.arm(rows)
    expect(d.take(rows[2])).toBe('pending')
    d.update(0, ZERO_SYNC)
    expect(d.take({ ...rows[2] })).toBe('missing')
    expect(d.take(rows[0])).toBe('active')
    d.jump(rows[1])
    expect(d.take(rows[2])).toBeNull()
    expect(d.take(rows[1])).toBe('pending')
    d.jump(rows[1], true)
    expect(d.cueStatus()?.queued?.of).toBe(rows[2])
    expect(d.update(2, ZERO_SYNC, true)!.to).toBeNull() // same scene, distinct cue
    expect(d.cue()).toMatchObject({ index: 2, reason: 'manual', at: 0, jump: null })
    d.update(3, ZERO_SYNC)
    expect(d.switches()).toBe(2)
    d.cut('glitch')
    expect(d.take(rows[2])).toBeNull()
    expect(d.update(3.1, ZERO_SYNC)!.to).toBe('tunnel')
    expect(d.take(rows[1])).toBeNull()
    expect(d.update(3.2, ZERO_SYNC)).toMatchObject({ from: 'tunnel', to: 'spectrum' })
    expect(d.switches()).toBe(4)
  })

  test.each(['next', 'prev'] as const)('%s blocks or supersedes Take before the update', direction => {
    const d = started()
    const [win, lose] = direction === 'next' ? [1, 2] : [2, 1]
    d[direction]()
    expect(d.take(rows[lose])).toBe('pending')
    d.update(.1, ZERO_SYNC)
    expect(d.cue()?.index).toBe(win)
    expect(d.take(rows[0])).toBeNull()
    d[direction]()
    d.update(.2, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: lose, reason: 'manual', jump: null })
    expect(d.switches()).toBe(3)
  })

  test.each(['step', 'take'] as const)('rearm discards a replaced %s target, Stop clears new work', command => {
    const d = started()
    if (command === 'step') d.next()
    else expect(d.take(rows[1])).toBeNull()
    d.arm(rows.with(1, { ...rows[1] }))
    expect(d.pending()).toBe(false)
    d.update(.1, ZERO_SYNC)
    expect(d.take(rows[2])).toBeNull()
    d.arm(null)
    expect(d.pending()).toBe(false)
    d.update(.2, ZERO_SYNC)
    expect(d.switches()).toBe(1)
  })
})

describe('Studio T9 document-only preset checks', () => {
  const defs = new Map<string, EffectDef>(['one', 'two'].map(id =>
    [id, { id, name: id, kind: 'filter', credit: '', inputs: [] }]))
  const saved: SceneDoc = {
    v: 1, id: 'spectrum', name: 'Saved', star: false,
    layers: [{ gen: { ref: 'none' }, fx: [{ ref: 'one' }], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  }
  const cue: Cue = { scene: saved.id, preset: 'Glow', bars: 'hold' }
  const rows: Cue[] = [{ scene: 'tunnel', bars: 'hold' }, cue]

  function setup() {
    const draft = structuredClone(saved)
    const list = [{ name: 'Glow', values: { amount: 1 } }]
    const guard = presetGuard(cue, () => saved, () => draft, doc => presetNode(doc, defs, () => list))
    return { draft, list, guard }
  }

  test('a parameter-only edit is allowed, another scene, node, effect or same-name redefinition is rejected', () => {
    const { draft, list, guard } = setup()
    const layer = draft.layers[0]
    layer.fx[0].values = { amount: 3 }
    expect(guard()).toBe(true)
    draft.id = 'other'
    expect(guard()).toBe(false)
    draft.id = saved.id
    layer.gen.ref = 'one' // an earlier node now wins, even with the same effect
    expect(guard()).toBe(false)
    layer.gen.ref = 'none'
    layer.fx[0].ref = 'two'
    expect(guard()).toBe(false)
    layer.fx[0].ref = 'one'
    list[0] = { name: 'Glow', values: { amount: 2 } }
    expect(guard()).toBe(false)
  })

  test('Take checks at request and again at entry, reserving the frame even on late rejection', () => {
    const { draft, guard } = setup()
    const d = createDirector(playlist)
    d.arm(rows)
    d.update(0, ZERO_SYNC)
    const fx = draft.layers[0].fx
    fx[0].ref = 'two'
    expect(d.take(cue, guard)).toBe('invalid')
    fx[0].ref = 'one'
    expect(d.take(cue, guard)).toBeNull()
    fx.pop()
    d.jump(cue, true)
    expect(d.update(.1, ZERO_SYNC)!.to).toBeNull()
    expect(d.switches()).toBe(1)
    expect(d.pending()).toBe(false)
    fx.push({ ref: 'one' })
    expect(d.take(cue, guard)).toBeNull()
    expect(d.update(.2, ZERO_SYNC)!.to).toBe('spectrum')
    expect(d.switches()).toBe(2)
  })

  test.each(['node', 'cue'] as const)('a replaced %s cancels guarded fresh entry and restores playlist', change => {
    const { draft, guard } = setup()
    const d = createDirector(playlist)
    d.next()
    d.arm([cue], [cue], guard)
    if (change === 'node') draft.layers[0].fx.pop()
    else d.arm([{ ...cue }])
    expect(d.update(0, ZERO_SYNC, true)).toEqual({ from: 'tunnel', to: null, mix: 0 })
    expect(d.cue()).toBeNull()
    expect(d.switches()).toBe(0)
    expect(d.pending()).toBe(false)
    expect(d.peek()).toBe('spectrum')
  })
})

test('Studio T11 private rehearsal ignores manual cuts, file jumps, steps and preset cycling until Return', () => {
  let presets = 0
  const d = createDirector(playlist, { ...auto({ presets: 8 }), cueBpm: 240,
    presetCount: () => 2, stepPreset: () => presets++ })
  const cue: Cue = { scene: playlist[0], bars: 'hold' }
  d.arm([cue], [cue], () => true, 'rehearsal')
  d.update(0, ZERO_SYNC)
  d.next()
  d.cut(playlist[2])
  d.jump(cue, true)
  expect(d.pending()).toBe(false)
  expect(d.update(8, ZERO_SYNC, true)!.from).toBe(playlist[0])
  d.prev()
  d.update(16, ZERO_SYNC)
  expect(d.switches()).toBe(1)
  expect(presets).toBe(0)
  d.arm(null)
  d.update(24, ZERO_SYNC)
  expect(presets).toBe(1)
})

describe('Scene Builder · compound clock', () => {
  const grid = bars(() => 1)
  const opts = { cueBpm: 240, confidentBars: 0 }
  const score = (scene = playlist[0]) => compositionCue({ scene, name: 'Two', fragments: [{ bars: 1 }, { bars: 1 }] })
  const plain: Cue = { scene: playlist[0], bars: 'hold' }

  test.each(['arm', 'take', 'rehearsal'])('SB-T9 %s at 8.99 holds zero to the first fully incoming frame', mode => {
    for (const scene of playlist.slice(0, 2)) {
      const d = createDirector(playlist, opts)
      const row = score(scene)
      if (mode === 'take') {
        d.arm([plain, row])
        d.update(8, grid(8))
        expect(d.take(row)).toBeNull()
      } else d.arm([row], [row], undefined, mode === 'rehearsal' ? mode : undefined)
      d.update(8.99, grid(8.99))
      expect(d.cue()).toMatchObject({ of: row, at: 0, left: 2 })
      d.update(9, grid(9))
      const fade = scene !== plain.scene
      expect(d.cue()!.at).toBeCloseTo(fade ? 0 : .01)
      const start = fade ? 10 : 8.99
      if (fade) {
        expect(d.update(start, grid(start))!.to).toBeNull()
        expect(d.cue()!.at).toBe(0)
      }
      d.update(start + .99, grid(start + .99))
      expect(d.cue()!.left).toBe(2)
      d.update(start + 1, grid(start + 1))
      expect(d.cue()!.left).toBe(1)
    }
  })

  test('AP-T3 compound seconds begin fully incoming, carry over rebases and reset on repeat', () => {
    const d = createDirector(playlist, opts)
    const row = score(playlist[1])
    d.arm([row])
    for (const t of [2, 2.5, 3]) {
      d.update(t, grid(t))
      expect(d.cue()!.seconds).toBe(0)
    }
    d.update(3.25, grid(3.25))
    d.rebase(3.3, 3.25, false)
    d.update(3.5, ZERO_SYNC)
    d.resetClock()
    d.update(3.75, grid(200))
    expect(d.cue()!.seconds).toBe(.75)
    d.update(6, grid(203))
    expect(d.switches()).toBe(2)
    expect(d.cue()!.seconds).toBe(0)
  })

  test('T1 compound bars and seconds start at the later of the attack and fade completion', () => {
    for (const attack of [.25, 20]) {
      const d = createDirector(playlist, opts)
      const rows = [score(playlist[1]), plain]
      d.arm(rows, rows, undefined, { waitAfter: 0 })
      d.update(0, grid(0))
      d.update(attack, grid(attack), false, attack)
      const start = Math.max(1, attack)
      d.update(start, grid(start))
      expect(d.cue()).toMatchObject({ index: 0, at: 0, seconds: 0 })
      d.update(start + .25, grid(start + .25))
      expect(d.cue()).toMatchObject({ index: 0, at: .25, seconds: .25 })
    }
  })

  test('SB-T6 SB-T10 offset corrections never replay a span and one late frame wraps once', () => {
    const row = compositionCue(legacyEyes())
    const d = createDirector([row.scene], opts)
    d.arm([row])
    const samples = [0, 15.99, 16.02, 15.77, 16.03, 25]
    const result = samples.map((bar, i) => {
      const t = [0, 15.99, 16.02, 16.021, 16.03, 25][i]
      d.update(t, { ...grid(t), bar }, true)
      expect(d.switches()).toBe(1)
      return span(row.composition!, d.cue()!.at).ordinal
    })
    expect(result).toEqual([0, 0, 1, 1, 1, 2])
    d.update(130, grid(130))
    expect(d.cue()!.at).toBe(0)
    expect(d.switches()).toBe(2)
  })

  test('SB-T10 fractional threshold, Hold and same-source re-entry', () => {
    const d = createDirector(playlist, opts)
    d.arm([score(), score(), plain])
    for (const t of [10.25, 12, 12.249]) d.update(t, grid(t))
    expect(d.switches()).toBe(1)
    d.update(12.25, grid(12.25))
    expect(d.cue()).toMatchObject({ at: 0, index: 1 })
    d.setHold(true)
    d.update(15.1, grid(15.1))
    expect(d.cue()).toMatchObject({ index: 1, left: 0 })
    d.setHold(false)
    d.update(15.2, grid(15.2))
    expect(d.cue()!.index).toBe(2)
    expect(d.switches()).toBe(3)
  })

  test('SB-T10 rebase, lost trust, restart and seek each consume one fallback interval', () => {
    const d = createDirector(playlist, opts)
    d.arm([score(), plain])
    d.update(0, grid(0))
    d.update(.3, grid(.5))
    d.rebase(.39, .5, true)
    d.update(.4, grid(.01))
    expect(d.cue()!.at).toBeCloseTo(.6)
    d.update(.5, ZERO_SYNC)
    d.update(.7, ZERO_SYNC)
    d.update(.8, grid(100))
    expect(d.cue()!.at).toBeCloseTo(1)
    d.update(.9, grid(100.25))
    d.update(1, grid(100.01))
    expect(d.cue()!.at).toBeCloseTo(1.35)
    d.resetClock()
    d.update(1.1, grid(260))
    expect(d.cue()!.at).toBeCloseTo(1.45)
    d.update(1.2, grid(260.6))
    expect(d.cue()!.of).toBe(plain)
  })

  test('SB-T12 retains a reordered object, suspends replacement during timecode wait and accepts the same pad', () => {
    const d = createDirector(playlist, opts)
    const row = score(), linked = { ...row, id: 'link' }, timed = { ...plain, time: 7 }
    d.arm([row, timed, plain])
    d.update(0, ZERO_SYNC)
    d.update(4, ZERO_SYNC)
    d.arm([plain, row, timed])
    expect(d.cue()).toMatchObject({ at: 4, index: 1, suspended: false })
    d.arm([plain, linked, timed])
    d.update(5, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ index: 1, suspended: true, waitsForTime: true })
    expect(d.take(linked)).toBeNull()
    d.jump(timed, true)
    d.update(6, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ at: 0, reason: 'manual', suspended: false })
    d.jump(timed, true)
    d.update(7, ZERO_SYNC)
    expect(d.cue()).toMatchObject({ of: timed, reason: 'timecode' })
  })

  test('SB-T12 auto presets stay enabled on unrelated ordinary rows', () => {
    let count = 0
    const d = createDirector(playlist, { ...opts, ...auto({ presets: 8 }), presetCount: () => 2, stepPreset: () => count++ })
    const row = score()
    d.arm([plain, row, { ...plain, time: 100 }])
    d.update(0, ZERO_SYNC)
    d.update(8, ZERO_SYNC)
    expect(count).toBe(1)
    d.next()
    d.update(9, ZERO_SYNC)
    d.update(17, ZERO_SYNC)
    expect(count).toBe(1)
    d.cut(playlist[1])
    d.update(18, ZERO_SYNC)
    d.update(26, ZERO_SYNC)
    expect(count).toBe(2)
  })
})

test('STSYNC-08 · only the matching rehearsal score takes the Studio media position', () => {
  const row = compositionCue(legacyEyes())
  const d = createDirector([row.scene])
  d.arm([row], [row], undefined, 'rehearsal')
  d.positionTrack(row, 12.5, 120)
  d.update(0, ZERO_SYNC)
  d.positionTrack({ ...row }, 60, 120)
  d.update(3, ZERO_SYNC)
  expect(d.cue()).toMatchObject({ seconds: 12.5, at: 6.25, trackBpm: 120, sure: true })
  d.positionTrack(row, 2, 120)
  expect(d.cue()).toMatchObject({ seconds: 2, at: 1 })
  d.arm(null)
  d.arm([row])
  d.positionTrack(row, 5, 120)
  d.update(4, ZERO_SYNC)
  expect(d.cue()?.trackBpm).toBeUndefined()
})

test('STSYNC-07 · direct track scrubs cut after the guard, natural crossings still fade', () => {
  const row: Cue = { scene: 'spectrum', bars: 'hold' }
  const d = createDirector(playlist)
  d.update(0, ZERO_SYNC)
  d.arm([row], [row], undefined, 'rehearsal')
  d.positionTrack(row, 0, 120)
  expect(d.update(1, ZERO_SYNC)).toMatchObject({ from: 'tunnel', to: 'spectrum' })
  d.positionTrack(row, 5, 120, true)
  expect(d.update(1.1, ZERO_SYNC)).toMatchObject({ from: 'spectrum', to: null })
  d.arm(null)
  const second = { ...row, scene: 'particles' }
  d.arm([second], [second], undefined, 'rehearsal')
  d.positionTrack(second, 9, 120, true)
  expect(d.update(1.2, ZERO_SYNC)).toMatchObject({ from: 'particles', to: null })
  d.arm(null)
  d.arm([row], [row], () => false, 'rehearsal')
  d.positionTrack(row, 8, 120, true)
  expect(d.update(1.3, ZERO_SYNC)).toMatchObject({ from: 'particles', to: null })
})
