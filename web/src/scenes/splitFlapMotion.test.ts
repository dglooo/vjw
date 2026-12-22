import { expect, test } from 'vitest'
import { splitFlapMotion } from './splitFlapMotion'
import { inscription } from './splitFlapPrint'

const knobs = { reveal: 0, rate: 1, hold: 3, intensity: 1, drop: 0, kick: 0, hats: 0 }
const song = { now: 0, dt: 1/60, bass: .66, energy: .77, kick: 0, silent: false }

test('the original name keeps the photo and edits respect the eight and five card rows', () => {
  expect(inscription('  атлетика   звука ')).toBeUndefined()
  expect(inscription('')).toBeUndefined()
  expect(inscription('ритм звука')).toEqual(['', '', 'Р', 'И', 'Т', 'М', '', '', 'З', 'В', 'У', 'К', 'А'])
  expect(inscription('ABCDEFGHIJKLMNOP')).toEqual([...'ABCDEFGHIJKLM'])
})

test('manual travel has a seated stop, a three-card peek and one aligned portrait', () => {
  const motion = splitFlapMotion()
  const pose = (reveal: number) => Array.from(motion(song, song.dt, 120, { ...knobs, reveal }, 0).uAngles)
  expect(pose(0)).toEqual(Array(13).fill(0))
  const peek = pose(.5)
  expect(peek.slice(0,10)).toEqual(Array(10).fill(0))
  expect(peek.slice(10).every(a => a > .8 && a < Math.PI/2)).toBe(true)
  expect(pose(1).every(a => Math.abs(a-Math.PI) < 1e-6)).toBe(true)
})

test.each([30, 60])('a fresh drop rolls across both rows and survives a fill at %i Hz', fps => {
  const move = splitFlapMotion(), dt = 1/fps
  let faces = 0, names = 0, moving = 0
  for (let frame = 0; frame < 24 * fps; frame++) {
    const now = frame*dt
    const groove = now < 20 && (now < 10 || now > 10.5)
    const bass = groove ? .66 + .13*Math.sin(now*12) : .1
    const music = { ...song, now, dt, bass, energy: groove ? .76 : .1 }
    const drop = now < .2 || frame === 2*fps ? 1 : 0
    const pose = move(music, dt, 120, { ...knobs, drop }, 1)
    if (now < 2 || now > 22.8) expect([pose.uOpen, pose.uPhase]).toEqual([0, 0])
    if (now >= 2.3 && now < 21.4) {
      expect(pose.uOpen).toBe(1)
      if (pose.uAngles.every(a => Math.abs(a-Math.PI) < .01)) faces++
      if (pose.uAngles.every(a => Math.cos(a) > .999)) names++
      if (pose.uAngles.some(a => Math.abs(Math.sin(a)) > .82)) moving++
    }
  }
  expect(faces).toBeGreaterThan(fps)
  expect(names).toBeGreaterThan(fps/2)
  expect(moving).toBeGreaterThan(fps)
})

test.each(['stop', 'seek', 'silence'])('%s releases a long hold without a second trigger', event => {
  const move = splitFlapMotion()
  let open = 0
  for (let i = 0; i < 250; i++) {
    const now = i < 60 ? i/60 : event === 'stop' ? 1 : i/60 + (event === 'seek' ? 50 : 0)
    const music = { ...song, now, silent: i >= 60 && event === 'silence' }
    open = move(music, song.dt, 120, { ...knobs, drop: i ? 1 : 0, hold: 16 }, 0).uOpen
    if (i === 59) expect(open).toBe(1)
  }
  expect(open).toBe(0)
})
