import { expect, test } from 'vitest'
import { gravityCamera, gravityMotion } from './blackGravityMotion'

test.each([30, 60])('the hand catches first, the curtain holds through a fill then drains at %i Hz', fps => {
  const move = gravityMotion(), dt = 1 / fps
  let lastTime = 0
  for (let i = 0; i <= 24 * fps; i++) {
    const now = i * dt, silent = now >= 8 && now < 8.45
    const play = !silent && (now < 20 || now >= 23)
    const bass = play ? .66 + .1 * Math.sin(12 * now) : .03
    const kick = play && i % (fps / 2) === 0 ? 1 : 0
    const music = { now, dt, kick, bass, energy: play ? .6 : .08, silent }
    const { open, flow, time, drops } = move(music, dt, 120, i === fps ? .68 : 0, 3, 0, 1, bass)
    expect(time).toBeGreaterThan(lastTime)
    lastTime = time
    if (now < 1 || now >= 23) expect([open, flow, drops[0]]).toEqual([0, 0, 652])
    if (i === fps) expect(open).toBeGreaterThan(0)
    if (flow > 0) expect([open, drops[0]]).toEqual([1, 801])
    if (now >= 1.35 && now < 1.68) {
      expect(open).toBe(1)
      expect(flow).toBeLessThan(1)
    }
    if (now >= 2 && now < 21.4) expect(flow).toBe(1)
  }
})

test.each(['seek', 'stop'])('%s releases the cord even if the last audio frame is strong', mode => {
  const move = gravityMotion()
  const dt = .05
  const step = (now: number, drop = 0) => move(
    { now, dt, bass: .7, kick: 1, energy: .7, silent: false }, dt, 120, drop, 3, 0, 1, .6)
  step(0, 1)
  for (let i = 1; i < 20; i++) step(i * dt)
  expect(step(1).flow).toBe(1)
  for (let i = 1; i < 40; i++) step(mode === 'stop' ? 1 : i * dt)
  expect(step(2).open).toBe(0)
})

test('a detached bead accelerates independently while the manual curtain changes length', () => {
  const move = gravityMotion(), dt = .02
  const height = (now: number, reveal: number) => move(
    { now, dt, bass: 0, kick: 0, energy: 0, silent: true }, dt, 120, 0, 3, reveal, 1, 0).drops[5]
  // Follow the leftmost bead through pinch-off and into free flight.
  const samples = Array.from({ length: 31 }, (_, i) => height(i * dt, i < 26 ? 1 : 0))
  const velocity = samples[28] - samples[27]
  expect(velocity).toBeGreaterThan(0)
  for (const i of [26, 28, 30]) {
    expect(samples[i] - 2 * samples[i - 1] + samples[i - 2]).toBeCloseTo(1692 * (.87 * dt) ** 2, 3)
  }
})

test('an inverted subject fits by aspect and yields the frame on opt-out, empty or flooded masks', () => {
  const camera = gravityCamera()
  const s = { area: .14, cx: .43, cy: .6, box: [.27, .12, .6, 1] as [number, number, number, number] }
  const a = camera(s, 16 / 9, 1, .5)!
  expect(a.mix).toBe(1)
  expect(a.fit[1]).toBeLessThan(0)
  expect(a.fit[0] / a.fit[1]).toBeCloseTo(9 / 16)
  expect(a.fit.slice(2)).toEqual([s.cx, s.box[1]])
  expect(camera(s, -16 / 9, .5, .1)!.fit[0]).toBeCloseTo(-a.fit[0])
  expect(camera(s, 1, 0, .1)).toBeNull()
  expect(camera(s, 0, 1, .1)).toBeNull()
  for (const area of [0, .65]) expect(camera({ ...s, area }, 1, 1, .1)).toBeNull()
})
