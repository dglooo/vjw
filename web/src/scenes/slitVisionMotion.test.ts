import { expect, test } from 'vitest'
import { eyeCrop, slitVisionMotion } from './slitVisionMotion'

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
