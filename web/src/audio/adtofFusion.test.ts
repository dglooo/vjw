import { expect, test } from 'vitest'
import type { Sources } from '../bind'
import type { AdtofEvent } from './adtofEvents'
import { createAdtofFusion } from './adtofFusion'
import type { Drum, Hit } from './drums'
import { createFeatures, DRUMS } from './features'
import { PRESETS } from './presets'
import { parseSettings } from './settings'

const kick = (frame: number): AdtofEvent => ({ frame, drum: 'kick' })
const native = (t: number, drum: Drum = 'kick'): Hit => ({ t, drum, strength: 3 })
const clock = (media: number, dt = .02) => ({ media, context: media, audioNow: media, dt, rate: 1 })
const unit = { ...PRESETS.default, sens: {} }

function replay(events: AdtofEvent[], position: number | null = .95) {
  const log: string[] = []
  const fusion = createAdtofFusion((drum, source, _, decision) => log.push([drum, source, decision].join(' ')))
  fusion.start(0, position, events)
  const frame = (t: number, hits: Hit[] = [], dt = .02) => fusion.frame(events, clock(t, dt), hits, unit)
  return { log, fusion, frame }
}

test.each([.040, .0400000005, .041])('both orders at %s s, preserving the winner’s tail', (gap) => {
  const paired = gap < .041
  const m = replay([kick(100)])
  expect(m.frame(1)).toEqual({ kick: 1 })
  expect(m.frame(1 + gap, [native(1 + gap)])).toEqual(paired ? { kick: Math.exp(-.02 / .12) } : {})
  expect(m.log).toEqual(['kick model accepted', paired ? 'kick native suppressed' : 'kick native accepted'])

  const n = replay([kick(104)])
  expect(n.frame(1.04 - gap, [native(1.04 - gap)])).toEqual({})
  expect(n.frame(1.04)).toEqual(paired ? {} : { kick: 1 })
  expect(n.log).toEqual(['kick native accepted', paired ? 'kick model suppressed' : 'kick model accepted'])
})

test('suppression never extends the window, and a later native winner hands back ownership', () => {
  const { frame, log } = replay([kick(100)])
  frame(1)
  frame(1.03, [native(1.03)])
  expect(frame(1.06, [native(1.06)])).toEqual({})
  expect(log).toEqual(['kick model accepted', 'kick native suppressed', 'kick native accepted'])
})

test('native wins ties, one restart per class per frame, same-stream rolls survive across frames', () => {
  const { frame, log } = replay([kick(100), { drum: 'snare', frame: 100 }, kick(106), kick(109)], .97)
  expect(frame(1.06, [native(1)])).toEqual({ snare: 1 })
  expect(frame(1.09, [native(1.09, 'hats')]).kick).toBe(1)
  expect(log).toEqual([
    'kick native accepted', 'kick model suppressed', 'snare model accepted', 'kick model collision',
    'hats native accepted', 'kick model accepted',
  ])
  const roll = replay([kick(100), kick(103)])
  expect(roll.frame(1).kick).toBe(1)
  expect(roll.frame(1.03).kick).toBe(1)
  expect(roll.log).toEqual(['kick model accepted', 'kick model accepted'])
})

test.each([0, 1])('sample before aging with saved dt and current preset at heat %i', (heat) => {
  const events = DRUMS.map(drum => ({ drum, frame: 0 }))
  const { fusion } = replay(events, null)
  const features = createFeatures()
  const settings = parseSettings({})
  const src: Sources = {}
  for (const d of DRUMS) features.hit(native(0, d))
  let t = 0
  for (const step of [.016, .044, .06, .02]) {
    const p = { ...unit, sens: { kick: t === 0 ? 2 : .45, hats: .7 } }
    const f = clock(t, step)
    const saved = f.dt
    features.fill(src, f.dt, settings, p)
    f.dt *= 1 + .5 * heat
    expect(fusion.frame(events, { ...f, dt: saved }, [], p)).toEqual({
      kick: src.kick, snare: src.snare, hats: src.hats,
    })
    t += saved
  }
})

test.each([44100, 48000])('project worklet timestamps and heard cursor at %i Hz with latency and rate', (sr) => {
  const events = [kick(100)]
  const times: number[] = []
  const f = createAdtofFusion((_, __, time) => times.push(time))
  const lag = 16 * 128 / sr
  f.start(9, .94, events)
  const c = { media: 1.04, context: 10, audioNow: 10 - lag, rate: 1.5, dt: .02 }
  expect(f.frame(events, c, [native(9.94, 'snare')], unit)).toEqual({})
  expect(times[0]).toBeCloseTo(.95, 12)
  expect(f.frame(events, { ...c, media: 1.08, context: 10.03, audioNow: 10.03 - lag }, [], unit)).toEqual({ kick: 1 })
  expect(times[1]).toBe(1)
})

test('zero waits for audible time, fires once through jitter, and rearms on replay only', () => {
  const events = [kick(0), kick(3)]
  const { fusion, frame, log } = replay(events, null)
  expect(fusion.frame(events, { ...clock(.01), context: .06 }, [], unit)).toEqual({})
  expect(frame(0)).toEqual({ kick: 1 })
  frame(.03)
  frame(.02)
  frame(.03)
  expect(log).toHaveLength(2)
  fusion.reset()
  expect(frame(.06, [native(.05)])).toEqual({})
  fusion.start(0, 0, events)
  expect(frame(0)).toEqual({})
  fusion.start(0, null, events)
  expect(frame(0)).toEqual({ kick: 1 })
  expect(log).toHaveLength(3)
})

test('pending seeds pairs, late coverage skips through the cursor and keeps the original window', () => {
  const events = [kick(100), kick(103), kick(106)]
  const { fusion, frame, log } = replay(events)
  fusion.start(0, .96, null)
  expect(fusion.frame(null, clock(.995), [native(.995)], unit)).toEqual({})
  expect(frame(1)).toEqual({})
  expect(frame(1.03)).toEqual({})
  expect(frame(1.06)).toEqual({ kick: 1 })
  expect(log).toEqual(['kick native accepted', 'kick model suppressed', 'kick model accepted'])
})

test('tiny seek replaces cursor, skips the seek position and rejects a stale drain 10 ms later', () => {
  const events = [kick(100), kick(103)]
  const { fusion, frame, log } = replay(events)
  expect(frame(1.04)).toEqual({ kick: 1 })
  fusion.start(10, 1, events)
  const seek = { ...clock(1.01), context: 10.01, audioNow: 9.999 }
  expect(fusion.frame(events, seek, [native(9.999)], unit)).toEqual({})
  expect(fusion.frame(events, { ...clock(1.04), context: 10.04, audioNow: 10.035 }, [], unit)).toEqual({ kick: 1 })
  expect(log).toEqual(['kick model accepted', 'kick model collision', 'kick model accepted'])
})

test.each([[1.08, .101], [1.12, .016]])('skip through heard time after a gap at %s, dt %s', (media, dt) => {
  const { frame, log } = replay([kick(100), kick(104), kick(108), kick(112), kick(115)])
  frame(1)
  expect(frame(media, [native(media - .01)], dt)).toEqual({})
  expect(log).toEqual(['kick model accepted'])
  expect(frame(media + .04).kick).toBe(1)
})
