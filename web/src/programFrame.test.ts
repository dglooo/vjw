import { expect, test } from 'vitest'
import { ZERO_SYNC } from './audio/sync'
import type { Fragment } from './composition'
import { createDirector } from './director'
import { programFrame } from './programFrame'
import { compositionCue, SLIT_LOOP_SCENE } from './setlist'

const phrase: Fragment = {
  bars: 8, portrait: 'phrase', preset: 'Phaser', stageFx: 'scanlines',
  maps: {
    eyeOrbit: { unit: 'ms', points: [
      { at: 0, source: 'hats', speed: 1.5, amount: 1 },
      { at: 4000, source: 'kick', speed: 1.2, amount: .9 },
    ] },
    phaserDepth: { unit: 'tick', points: [{ at: 8, source: 'fixed', amount: .65 }] },
    scanlines: { unit: 'tick', points: [
      { at: 0, source: 'snare', amount: .8 }, { at: 32, source: 'off', amount: 1 },
    ] },
  },
}
function setup(...fragments: Fragment[]) {
  const row = compositionCue({ scene: SLIT_LOOP_SCENE, name: 'Test', fragments })
  const d = createDirector([row.scene])
  d.arm([row])
  const shot = d.update(0, ZERO_SYNC)!
  const frame = programFrame()
  let entry = { switches: d.switches(), cue: row, check: () => true }
  const src = { kick: .5, hats: 1, snare: .25 }
  const draw = (at: number, seconds: number, available = true, mute: string[] = [], dt = .05, trackBpm?: number) => {
    const clip = frame.step(shot, { ...d.cue()!, at, seconds, trackBpm }, entry.switches, entry, entry, [row])!
    const strength = frame.sample(src, available, mute, dt)
    return { clip, strength }
  }
  return { draw, src, drums: frame.drums, shot, repeat() { entry = { ...entry, switches: entry.switches + 1 } } }
}

test('AP-T2 exact seconds and ticks hold independent winning points and sample an already held source', () => {
  const { draw, drums } = setup(phrase)
  drums.reset(0)
  drums.hit({ drum: 'snare', t: 0 })
  drums.hit({ drum: 'kick', t: 0 })
  expect(draw(0, 0).strength).toBe(.2)
  expect(draw(.499999, 1).clip.phaserDepth).toBeUndefined()
  expect(draw(.5, 2).clip.phaserDepth).toBe(.65)
  expect(draw(2, 3.999999).strength).toBe(0)
  expect(draw(2, 3.999999).clip.signals.eyeOrbit?.point.source).toBe('hats')
  const { clip } = draw(2, 4)
  expect(clip.signals.eyeOrbit).toMatchObject({ point: { source: 'kick' }, level: .5, value: .45 })
  expect(draw(3, 5).clip.phaserDepth).toBe(.65)
})

test('AP-T2 skip unseen spans, boundary wins, final hold freezes selectors but keeps sampling', () => {
  const { draw, src, drums, repeat } = setup(phrase, { bars: 1 }, phrase)
  drums.reset(0)
  drums.hit({ drum: 'hats', t: 0 })
  draw(0, 0)
  expect(draw(9, 4).clip).toMatchObject({ ordinal: 2, seconds: 0, signals: { eyeOrbit: { level: 1 } } })
  const last = draw(16.8, 7.9).clip.portraitLook
  src.hats = .6
  const held = draw(17, 9).clip
  expect(held).toMatchObject({ held: true, signals: { eyeOrbit: { level: .6 } } })
  expect(held.seconds).toBeCloseTo(3.9)
  expect(held.portraitLook).not.toBe(last)
  repeat()
  draw(0, 0)
  const skipped = draw(18, 30).clip
  expect(skipped).toMatchObject({ held: true, seconds: 0, ordinal: 2 })
  expect(skipped.phaserDepth).toBeUndefined()
})

test('AP-T3 C1 seek and fast pause/play reject pre-epoch hits already ahead of heard time 9.85', () => {
  const { draw, drums, repeat } = setup(phrase)
  drums.reset(10)
  drums.hit({ drum: 'kick', t: 9.95 })
  drums.hit({ drum: 'hats', t: 10 })
  expect(draw(0, 0).clip.signals.eyeOrbit?.level).toBe(1)
  expect(draw(2, 4).clip.signals.eyeOrbit?.level).toBe(0)
  drums.hit({ drum: 'kick', t: 14 })
  expect(draw(2, 4.1).clip.signals.eyeOrbit?.level).toBe(.5)
  drums.reset(14.2)
  drums.reset(14.21)
  drums.hit({ drum: 'kick', t: 14.205 })
  expect(draw(2, 4.3).clip.signals.eyeOrbit?.level).toBe(0)
  repeat()
  expect(draw(0, 0).clip.signals.eyeOrbit?.level).toBe(0)
})

test('AP-T3 C4 first fully incoming pose matches repeat, phase steps bounded through hold', () => {
  const { draw, shot, repeat } = setup({ ...phrase, maps: { eyeOrbit: { unit: 'ms', points: [
    { at: 0, source: 'fixed', amount: 1, speed: 1.5 },
    { at: 1000, source: 'off', amount: 1, speed: 1.5 },
  ] } } })
  const pose = { portraitLook: 1, portraitPitch: 0 }
  shot.from = 'other'
  shot.to = SLIT_LOOP_SCENE
  for (let i = 0; i < 10; i++) expect(draw(0, 0).clip).toMatchObject(pose)
  shot.from = shot.to
  shot.to = null
  expect(draw(0, 0).clip).toMatchObject(pose)
  expect(draw(.5, .6).clip.portraitLook).toBeCloseTo(Math.cos(.3 * Math.PI))
  expect(draw(8, 2, false, [], 1).clip.portraitPitch).toBeCloseTo(.92 * Math.sin(.6 * Math.PI))
  repeat()
  expect(draw(0, 0).clip).toMatchObject(pose)
  expect(Math.hypot(draw(1, 1).clip.portraitLook!, draw(1, 1).clip.portraitPitch!)).toBe(0)
})

test('AP-T4 missing, muted and invalid levels go silent, fixed and off stay independent', () => {
  const { draw, drums, src } = setup(phrase)
  drums.reset(0)
  drums.hit({ drum: 'hats', t: 0 })
  draw(0, 0)
  expect(draw(1, 1, false).clip.signals.eyeOrbit).toMatchObject({ available: false, value: 0 })
  expect(draw(1, 1, true, ['hats']).clip.signals.eyeOrbit?.level).toBe(0)
  for (const hats of [NaN, Infinity, -1, 2, .6, .2, 0]) {
    src.hats = hats
    expect(draw(1, 1).clip.signals.eyeOrbit?.level).toBe(hats > 0 && Number.isFinite(hats) ? Math.min(hats, 1) : 0)
  }
  Reflect.deleteProperty(src, 'hats')
  expect(draw(1, 1).clip.signals.eyeOrbit?.level).toBe(0)
  expect(draw(2, 2, false)).toMatchObject({ strength: 0, clip: { phaserDepth: .65 } })
})

test('STSYNC-08 · late entry and reverse rebuild fragment-local millisecond and tick winners', () => {
  const { draw } = setup({ bars: 16 }, { ...phrase, maps: {
    scanlines: { unit: 'ms', points: [{ at: 2000, source: 'fixed', amount: .25 }] },
    eyeOrbit: { unit: 'ms', points: [{ at: 2000, source: 'fixed', amount: .5, speed: 1 }] },
    phaserDepth: { unit: 'tick', points: [{ at: 16, source: 'fixed', amount: .4 }] },
  } })
  const seek = (sec: number) => draw(sec / 2, sec, true, [], .05, 120)
  expect(seek(34)).toMatchObject({ strength: .25, clip: { ordinal: 1, local: 1, seconds: 2, phaserDepth: .4 } })
  const early = seek(33)
  expect(early.clip.signals).toEqual({})
  expect(early.clip.portraitPitch).toBeUndefined()
  expect(early.clip.portraitLook).toBeUndefined()
  expect(early.clip.phaserDepth).toBeUndefined()
  expect(early.strength).toBeUndefined()
  expect(seek(34).strength).toBe(.25)
})
