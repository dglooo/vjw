import { expect, test } from 'vitest'
import { rootsMotion } from './rootsMotion'

const music = { now: 0, dt: 1/60, silent: false, energy: .76, bass: .69, kick: 0 }
const controls = {
  kick: 0, hats: 0, bass: 1, sub: 1, subBody: 1, kickStroke: 1, bassDepth: 1,
  drop: 0, rate: 1, hold: 3, reveal: 0,
}

test.each([30, 60])('on beat or off, each kick punches through sustained bass from the intro at %i Hz', fps => {
  const both = rootsMotion(), solo = rootsMotion(), drum = rootsMotion()
  let peak = -1, trough = 1
  for (let i = 0; i < fps; i++) {
    const now = i/fps
    const kick = i===0 || i===Math.floor(.37*fps) ? 1 : 0
    const f = { ...music, now, dt: 1/fps, kick }, v = { ...controls, kick }
    const pose = both(now, 173, f, v)
    const low = solo(now, 173, f, { ...v, kickStroke: 0 })
    const hit = drum(now, 173, f, { ...v, bassDepth: 0 })
    expect(pose.uOpen).toBe(0)
    expect(pose.uStroke).toBeCloseTo(low.uStroke + hit.uStroke, 10)
    expect(pose.uBass).toBe(low.uStroke)
    if (kick) {
      expect(pose.uStroke - low.uStroke).toBeGreaterThan(.6)
      expect(pose.uDust).toContain(0)
    } else expect(pose.uDust).not.toContain(0)
    if (Math.abs(now-.1)<.001) expect(hit.uStroke).toBeLessThan(-.15)
    peak = Math.max(peak,low.uStroke)
    trough = Math.min(trough,low.uStroke)
  }
  expect(peak-trough).toBeGreaterThan(.5)
})

test('a second attack above the previous tail restarts the stroke, silence and seeks settle it', () => {
  const move = rootsMotion()
  const frame = (now: number, kick: number, silent = false) =>
    move(now, 146, { ...music, now, kick, silent }, { ...controls, kick })
  frame(0,1)
  frame(.07,.55)
  expect(frame(.1,1).uDust).toContain(0)
  for (let i = 1; i <= 32; i++) frame(.1+i/60,1,true)
  expect(frame(.65,1,true).uStroke).toBe(0)
  expect(frame(.7,1).uStroke).toBeGreaterThan(0)
  const seek = frame(.06,1)
  expect(seek.uStroke).toBe(0)
  expect(Math.min(...seek.uDust)).toBeGreaterThan(1)
})

test('a drop blooms once, hats release petals through a long groove, weak music closes the flowers', () => {
  const move = rootsMotion()
  let open = 0
  for (let i = 0; i <= 25*30; i++) {
    const now = i/30, groove = now<21, kick = groove && i%15===0 ? 1 : 0
    const f = { ...music, dt: 1/30, now, kick, energy: groove ? .71 : .1, bass: groove ? .64 : .06 }
    const pose = move(now, 120, f, { ...controls, kick, hats: i%4===0 ? 1 : 0, drop: i===30 ? 1 : 0 })
    open = pose.uOpen
    if (now<1) expect(open).toBe(0)
    if (now>2 && groove) expect(open).toBe(1)
    if (i===600) expect(pose.uPetals).toContain(0)
  }
  expect(open).toBe(0)
})
