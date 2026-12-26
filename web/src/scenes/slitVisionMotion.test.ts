import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { store } from '../store'
import { cleanPlateMix, slitGazeMotion, slitPhaserMotion, stepGaze, timedPhaser } from './slitGazeMotion'
import { eyeCrop, slitVisionMotion } from './slitVisionMotion'

const hand = (action?: ManualDrop['action'], owned = action !== 'start'): ManualDrop =>
  ({ action, owned, reversible: false, active: false })

test('D5 Clean keeps a live dart after 16 beats without a new path, leaving timed phrases alone', () => {
  const phase = slitPhaserMotion()
  const at = (t: number, drop: number, h: ManualDrop, enabled = true) => phase(t, 120, drop, enabled, 2, 1, h)
  const muted = hand('start')
  at(0, .1, muted)
  expect(muted).toMatchObject({ reversible: true, active: false })
  const start = hand('start'), busy = hand(), end = hand()
  expect(at(.1, 1, start)?.trigger).toBe(true)
  expect(start.active).toBe(true)
  at(.2, 0, hand())
  expect(at(4, 1, busy)?.trigger).toBe(false)
  expect(busy.active).toBe(true)
  expect(at(16.6, 0, end)).toMatchObject({ look: -1, open: 1, shutter: 1, wave: 1, photo: 0 })
  expect(end).toMatchObject({ active: true, busy: true })
  expect(at(17.1, 1, hand())).toMatchObject({ trigger: false, look: .96 })
  const stop = hand('release')
  expect(at(17.2, 1, stop)?.look).toBeCloseTo(.96)
  expect(stop).toMatchObject({ active: false, busy: true })
  expect(at(17.32, 0, hand(undefined, false))?.look).toBeCloseTo(.48)
  expect(at(17.4, 1, hand('start'))?.trigger).toBe(true)
  expect(at(17.9, 0, hand())?.look).toBe(.98)
  const timed = hand('start')
  expect(at(18, 1, timed, false)).toBeUndefined()
  expect(timed.reversible).toBe(false)
  expect(timedPhaser(.25, 120)).toMatchObject({ trigger: false, look: -1 })
})

test('O4 only a manual Clean gesture advances and returns with a frozen audio clock', () => {
  const phase = slitPhaserMotion()
  const tick = (h: ManualDrop, drop = +(h.action === 'start')) => phase(12, 120, drop, true, 1, 1, h, .05)!
  tick(hand('start'))
  for (let i = 0; i < 9; i++) tick(hand())
  expect(tick(hand())).toMatchObject({ photo: 0, look: -1 })
  expect(tick(hand('release'))).toMatchObject({ photo: 0, look: -1 })
  const fading = tick(hand(undefined, false))
  expect(fading.photo).toBeGreaterThan(0)
  expect(fading.photo).toBeLessThan(1)
  for (let i = 0; i < 4; i++) tick(hand(undefined, false))
  const idle = hand(undefined, false)
  expect(tick(idle)).toMatchObject({ photo: 1, look: 0 })
  expect(idle.busy).toBeFalsy()
  expect(tick(hand(undefined, false), 1).trigger).toBe(true)
  expect(tick(hand(undefined, false)).beat).toBe(0)
})

test('D5 Gaze returns from a fixation without a second face step and can restart inside the busy window', () => {
  const gaze = slitGazeMotion()
  const step = (h: ManualDrop, drop = +(h.action === 'start')) => gaze(.05, 120, drop, .05, 1, h)
  const start = hand('start'), stop = hand('release')
  expect(step(start).trigger).toBe(true)
  expect(start.active).toBe(true)
  for (let i = 0; i < 8; i++) step(hand())
  expect(step(stop)).toMatchObject({ trigger: false })
  expect(stop.active).toBe(false)
  const closing = step(hand(undefined, false)).look
  expect(closing).toBeGreaterThan(-1)
  expect(closing).toBeLessThan(0)
  expect(step(hand(undefined, false), 1).trigger).toBe(false)
  expect(step(hand('start')).trigger).toBe(true)
  const end = hand()
  for (let i = 0; i < 180; i++) step(hand())
  expect(step(end, 1)).toMatchObject({ open: 1, macro: 0, print: 1, trigger: false })
  expect(end).toMatchObject({ active: true, busy: true })
  step(hand('release'))
  const shutter = hand(undefined, false)
  expect(step(shutter).open).toBeGreaterThan(0)
  expect(shutter.busy).toBe(true)
})

test('D5 circuit closes from a partial opening, keeps scrolling and sustains the rush', () => {
  const circuit = slitVisionMotion()
  const step = (h: ManualDrop) => circuit(.05, 120, 0, 0, 0, +(h.action === 'start'), 0, 0, 1, .05, 1, h)
  const start = hand('start'), stop = hand('release')
  step(start)
  expect(start.active).toBe(true)
  step(hand())
  const before = step(hand())
  step(stop)
  const after = step(hand(undefined, false))
  expect(after.reveal).toBeLessThan(before.reveal)
  expect(after.reveal).toBeGreaterThan(0)
  expect(after.open).toBeLessThan(before.open)
  expect(after.time).toBeGreaterThan(before.time)
  expect(stop.active).toBe(false)
  const again = hand('start'), late = hand(), end = hand()
  step(again)
  expect(again.active).toBe(true)
  for (let i = 0; i < 60; i++) step(hand())
  step(late)
  expect(late.active).toBe(true)
  for (let i = 0; i < 6; i++) step(hand())
  expect(step(end)).toMatchObject({ open: 1, shutter: 1, reveal: 1 })
  expect(end).toMatchObject({ active: true, busy: true })
  step(hand('release'))
  for (let i = 0; i < 18; i++) step(hand(undefined, false))
  const tail = hand(undefined, false)
  expect(step(tail).reveal).toBeGreaterThan(0)
  expect(tail.busy).toBe(true)
  for (let i = 0; i < 6; i++) step(hand(undefined, false))
  const rest = hand(undefined, false)
  expect(step(rest).reveal).toBe(0)
  expect(rest.busy).toBeFalsy()
})

test('O4 Slit reports automatic motion through the slow shutter, excluding idle animation', () => {
  const phase = slitPhaserMotion(), gaze = slitGazeMotion(), circuit = slitVisionMotion()
  const busy = (i: number) => {
    const a = hand(undefined, false), b = hand(undefined, false), c = hand(undefined, false)
    const drop = +(i === 0)
    phase(i * .05, 120, drop, true, 2, 1, a)
    gaze(.05, 120, drop, .05, 2, b)
    circuit(.05, 120, 0, 0, 0, drop, 0, i * .05, 0, .05, 2, c)
    return [a, b, c].map(h => !!h.busy && !h.active)
  }
  const seen = Array.from({ length: 340 }, (_, i) => busy(i))
  expect(seen[0]).toEqual([true, true, true])
  expect(seen[75]).toEqual([true, true, true]) // circuit's regular band has closed
  expect(seen[110]).toEqual([true, true, false]) // Gaze's shutter is returning
  expect(seen[260]).toEqual([true, false, false]) // Clean has dissolved
  expect(seen[320]).toEqual([false, false, false])
})

test('O4 transport reset clears Slit ownership and motion without a synthetic drop', () => {
  const phase = slitPhaserMotion(), gaze = slitGazeMotion(), circuit = slitVisionMotion()
  const run = (start: boolean, reset = false) => {
    const next = () => ({ ...hand(start ? 'start' : undefined), reset })
    const a = next(), b = next(), c = next()
    const p = phase(start ? 0 : .5, 120, +start, true, 1, 1, a)
    const g = gaze(.05, 120, +start, .05, 1, b)
    const m = circuit(.05, 120, 0, 0, 0, +start, 0, 0, 1, .05, 1, c)
    return [!!a.active, !!b.active, !!c.active, p?.photo, g.trigger, m.open]
  }
  run(true)
  run(false)
  expect(run(false, true)).toEqual([false, false, false, 1, false, 0])
})

test('Journey follows the grille clock through etched eyes, skin, alternating close-ups and back', () => {
  const motion = slitVisionMotion()
  const at = (t: number) => motion(.016, 174, 0, 0, 0, 0, 0, t, 1)
  expect(at(0).reveal).toBe(0)
  expect(at(7.3).reveal).toBe(0)
  expect(at(8.5).reveal).toBeGreaterThan(.5)
  expect(at(9.2)).toMatchObject({ reveal: 1, print: 0, macro: 0, tracks: 0 })
  expect(at(12)).toMatchObject({ reveal: 1, print: 1, macro: 1 })
  expect(at(13.7).reveal).toBe(0)
  expect(at(24)).toMatchObject({ reveal: 1, print: 1, macro: -1 })
})

test('an early drop preempts the grille once and yields even if held', () => {
  const motion = slitVisionMotion()
  const held = Array.from({ length: 100 }, (_, i) => motion(.05, 174, 0, 0, 0, 1, 0, i * .05, 1))
  expect(held[0].reveal).toBeLessThan(.05)
  expect(held[9]).toMatchObject({ reveal: 1, print: 1, open: 1 })
  expect(held[40].reveal).toBe(1)
  expect(held.at(-1)?.reveal).toBe(0)
})

test('D5 the next automatic circuit rise keeps the original attack even during the last rush', () => {
  const circuit = slitVisionMotion()
  const step = (drop: number) => circuit(.05, 120, 0, 0, 0, drop, 0, 0, 1)
  const first = step(1)
  for (let i = 0; i < 60; i++) step(0)
  expect(step(1).reveal).toBe(first.reveal)
})

test('camera and FILE frame the same pair, preserve source detail and never sample outside an edge', () => {
  const stage = 16 / 9
  for (const dx of [1, -1, 2.8, -.6]) {
    const [x, y, w, h] = eyeCrop(.95, .03, .4, stage, dx, 720, .55, 0)
    expect(Math.abs(w) / h).toBeCloseTo(Math.abs(dx))
    expect(x + Math.abs(w) / 2).toBeLessThanOrEqual(1)
    expect(y - h / 2).toBeGreaterThanOrEqual(0)
  }
  const pair = eyeCrop(.5, .4, .31, stage, -1, 1080, 1, 0)
  expect(pair[2]).toBeLessThan(0)
  expect(.31 / pair[3]).toBeCloseTo(.60)
  const close = eyeCrop(.5, .4, .31, stage, -1, 1080, 1, 1)
  expect((.5 - close[0]) / close[2] * stage).toBeCloseTo(.30)
  const far = eyeCrop(.5, .4, .05, stage, 1, 1080, 1, 1)
  expect(far[3] * 1080).toBeCloseTo(93)
})

test('gated kick and snare steer opposite ways, idle visits the full score and a held drop opens only once', () => {
  const start = (kick: number, snare: number) => slitVisionMotion()(.05, 0, kick, snare, 0, 0, 0).sweep
  expect(start(1, 0)).toBeGreaterThan(start(0, 0))
  expect(start(0, 1)).toBeLessThan(start(0, 0))
  const motion = slitVisionMotion()
  const idle = Array.from({ length: 350 }, () => motion(.05, 0, 0, 0, 0, 0, 0))
  expect(idle.some(m => m.print === 1)).toBe(true)
  expect(idle.some(m => m.wire === 1)).toBe(true)
  expect(idle.at(-1)?.tracks).toBe(1)
  const drop = Array.from({ length: 90 }, () => motion(.05, 160, 0, 0, 0, 1, 0))
  expect(drop[0].open).toBeLessThan(.05)
  expect(drop[9]).toMatchObject({ open: 1, print: 1, tracks: 0, wire: 0 })
  expect(drop.at(-1)?.open).toBe(0)
})

test('Gaze opens on one drop and completes two opposite fixations before the shutters return', () => {
  const motion = slitGazeMotion()
  const held = Array.from({ length: 100 }, () => motion(.05, 180, 1))
  expect(held.filter(m => m.trigger)).toHaveLength(1)
  expect(held[10]).toMatchObject({ look: -1, open: 1, macro: 0, print: 1 })
  expect(held[25]).toMatchObject({ look: 1, open: 1, macro: 0, print: 1 })
  expect(held[44]).toMatchObject({ look: 0, open: 1 })
  expect(held[60].open).toBe(0)
  motion(.05, 180, 0)
  expect(motion(.05, 180, 1).trigger).toBe(true)
})

test('Gaze loops without a drop, swapping banks only in the clear and visiting both eyes', () => {
  const motion = slitGazeMotion()
  const phrase = Array.from({ length: 650 }, () => motion(.05, 120, 0))
  expect(new Set(phrase.filter(m => !m.open).map(m => m.mask))).toEqual(new Set(['bars', 'fine', 'chevron']))
  for (const [i, m] of phrase.entries()) {
    if (i && m.mask !== phrase[i - 1].mask) expect(m.open).toBeGreaterThan(.96)
  }
  for (const side of [-1, 1]) {
    expect(phrase.some(m => m.macro === side)).toBe(true)
    expect(phrase.some(m => m.look === side && m.open === 1)).toBe(true)
  }
})

test('Gaze shares the current face between live steps and fresh drops only', () => {
  const motion = slitGazeMotion()
  const face = () => store.getSnapshot().gazeFace
  const frames = (n: number, drop: number) => {
    for (let i = 0; i < n; i++) if (motion(.05, 160, drop).trigger) stepGaze('drop')
  }
  try {
    store.patch({ gazeActive: true })
    frames(1, 1)
    expect(face()).toBe(0)
    store.patch({ gazeAuto: true })
    frames(90, 1)
    expect(face()).toBe(0)
    stepGaze(-1)
    expect(face()).toBe(1)
    frames(500, 0)
    expect(face()).toBe(1)
    frames(90, 1)
    expect(face()).toBe(0)
    stepGaze(1)
    store.patch({ gazeAuto: false })
    frames(1, 0)
    frames(1, 1)
    expect(face()).toBe(1)
    store.patch({ gazeActive: false, gazeAuto: true })
    stepGaze(1)
    expect(face()).toBe(1)
    stepGaze('drop')
    expect(face()).toBe(1)
  } finally {
    store.patch({ gazeActive: false, gazeAuto: false, gazeFace: 0 })
  }
})

test('Phaser catches the first drop, holds each fixation fully revealed, then waits for a fresh edge', () => {
  const phase = slitPhaserMotion()
  let tick = 0
  const frames = (count: number, drop: number) => Array.from({ length: count }, () => phase(tick++ / 100, 150, drop, true)!)
  const run = frames(850, 1)
  expect(run[0].trigger).toBe(true)
  expect(run.filter(p => p.trigger)).toHaveLength(1)
  expect(run[39].look).toBe(-1)
  expect(run[54].look).toBe(-1)
  expect(run[79].look).toBeGreaterThan(.9)
  expect(run.some(p => p.pitch > .9 && p.wave === 1)).toBe(true)
  expect(run.filter(p => p.look || p.pitch).every(p => p.open === 1 && p.print === 1)).toBe(true)
  expect(run.at(-1)).toMatchObject({ look: 0, pitch: 0, wave: 0, open: 0 })
  expect(frames(1800, 0).every(p => !p.trigger && !p.look && !p.pitch && !p.wave)).toBe(true)
  expect(frames(40, 1).at(-1)!.look).toBeGreaterThan(.9)
  phase(tick++ / 100, 150, 1, false)
  expect(frames(1, 1)[0]).toMatchObject({ trigger: false, look: 0, wave: 0 })
})

test('Phaser locks the drop tempo on the audio clock across missed frames and tempo corrections', () => {
  const phase = slitPhaserMotion()
  expect(phase(10, 120, 1, true)).toMatchObject({ trigger: true, beat: 0 })
  expect(phase(11, 180, 0, true)?.beat).toBe(2)
  expect(phase(10.99, 180, 0, true)?.beat).toBe(2)
  expect(phase(17, 180, 0, true)?.beat).toBe(14)
  expect(phase(18, 180, 0, true)?.beat).toBe(16)
})

test('Clean Drop shows the unmodified photo until the drop, and the whole Phaser score between dissolves', () => {
  expect(cleanPlateMix(0)).toBe(1)
  expect(cleanPlateMix(.225)).toBeCloseTo(.5)
  expect(cleanPlateMix(.5)).toBe(0)
  expect(cleanPlateMix(15)).toBe(0)
  expect(cleanPlateMix(15.775)).toBeCloseTo(.5)
  expect(cleanPlateMix(16)).toBe(1)
})

test('LC-T2 changing FX speed keeps native drop admission and aperture independent', () => {
  const ref = slitGazeMotion(), test = slitGazeMotion()
  for (let i = 0; i < 600; i++) {
    const drop = +(i % 70 === 0)
    const a = ref(.025, 120, drop)
    const b = test(i < 300 ? .05 : .00625, 120, drop, .025)
    expect([b.trigger, b.open, b.mask]).toEqual([a.trigger, a.open, a.mask])
  }
})

test('LC-T2 Phaser integrates heard deltas but keeps a single 16-beat Clean window', () => {
  const tick = slitPhaserMotion()
  const at = (s: number, pace: number, drop = 0) => tick(20 + s, 120, drop, true, 2, pace)!
  expect(at(0, 1, 1)).toMatchObject({ beat: 0, dart: 0, trigger: true })
  expect(at(1, 1)).toMatchObject({ beat: 2, dart: 2 })
  expect(at(2, .25)).toMatchObject({ beat: 4, dart: 2.5 })
  expect(at(1.95, .25)).toMatchObject({ beat: 4, dart: 2.5 })
  expect(at(4, 2, 1)).toMatchObject({ beat: 8, dart: 10.5, trigger: false })
  expect(at(7.5, .25)).toMatchObject({ beat: 15, look: 0, pitch: 0 })
  expect(at(8, .25)).toMatchObject({ beat: 16, look: 0, pitch: 0, wave: 0, shutter: 1 })
  expect(at(8.1, .25, 1).trigger).toBe(true)
})

test('SB-T6 timed Phaser restarts its lead-in, alternates every four bars and never fires a drop', () => {
  const at = (bars: number) => timedPhaser(bars, 120)
  expect(at(0)).toMatchObject({ beat: 0, trigger: false, look: 0, pitch: 0, wave: 0 })
  expect(at(.125)).toMatchObject({ beat: .5, look: 0, shutter: 1, open: 1 })
  expect(at(.25)).toMatchObject({ beat: 1, look: -1, pitch: .15 })
  expect(at(3.875)).toMatchObject({ beat: 15.5, look: 0, pitch: 0 })
  expect(at(4)).toEqual(at(0))
  expect(at(4.25)).toMatchObject({ beat: 1, look: .98, pitch: -.16 })
  expect(at(8.25)).toEqual(at(.25))
  const legacy = slitPhaserMotion()
  legacy(0, 120, 1, true)
  for (let i = 0; i < 64; i++) {
    expect(at(i / 16)).toEqual({ ...legacy(i / 8, 120, 0, true), trigger: false })
  }
})

test('SB-T11 disabling legacy Phaser cancels motion and consumes held edges during authored looks', () => {
  const motion = slitPhaserMotion()
  expect(motion(0, 120, 1, true)?.trigger).toBe(true)
  expect(motion(.5, 120, 0, true)?.look).toBe(-1)
  expect(motion(1, 120, 0, false)).toBeUndefined()
  expect(motion(2, 120, 1, false)).toBeUndefined()
  expect(motion(3, 120, 1, true)).toMatchObject({ trigger: false, beat: 16, look: 0 })
  motion(4, 120, 0, true)
  expect(motion(5, 120, 1, true)?.trigger).toBe(true)
})
