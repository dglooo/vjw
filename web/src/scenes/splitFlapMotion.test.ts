import { expect, test } from 'vitest'
import { splitFlapMotion } from './splitFlapMotion'
import { inscription } from './splitFlapPrint'

const knobs = { reveal: 0, rate: 1, hold: 3, intensity: 1, air: 1, drop: 0, kick: 0, hats: 0 }
const song = { now: 0, dt: 1/60, bass: .66, energy: .77, kick: 0, silent: false }

test('the original name keeps the photo and edits respect the eight and five card rows', () => {
  expect(inscription('  атлетика   звука ')).toBeUndefined()
  expect(inscription('')).toBeUndefined()
  expect(inscription('ритм звука')).toEqual(['', '', 'Р', 'И', 'Т', 'М', '', '', 'З', 'В', 'У', 'К', 'А'])
  expect(inscription('ABCDEFGHIJKLMNOP')).toEqual([...'ABCDEFGHIJKLM'])
})

test('manual travel keeps the selected three-card peek and ends at the first musical crest', () => {
  const motion = splitFlapMotion()
  const pose = (reveal: number) => Array.from(motion(song, song.dt, 120, { ...knobs, reveal }, 0).uAngles)
  expect(pose(0)).toEqual(Array(13).fill(0))
  for (const [reveal, ...tips] of [[.5, .438, .36, .412], [1, .65, .473, .434]]) {
    const peek = pose(reveal)
    expect(peek.slice(0,10)).toEqual(Array(10).fill(0))
    tips.forEach((angle, i) => expect(peek[10+i]).toBeCloseTo(angle*Math.PI, 5))
  }
})

test.each([30, 60])('a fresh drop varies the peeks across a long groove and fill at %i Hz', fps => {
  const move = splitFlapMotion(), dt = 1/fps
  const widths = new Set<number>(), slots = new Set<number>()
  let last = 2, gap = 0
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
      let visible = 0
      pose.uAngles.forEach((angle, i) => {
        if (angle > .38*Math.PI) {
          visible++
          slots.add(i)
        }
      })
      widths.add(visible)
      if (visible) last = now
      gap = Math.max(gap, now-last)
    }
  }
  expect(widths).toEqual(new Set([0, 1, 2, 3]))
  expect(slots).toEqual(new Set([8, 9, 10, 11, 12]))
  expect(gap).toBeLessThan(1.5)
})

test.each([30, 60])('neither full controls nor a live drop can turn the sign into a portrait at %i Hz', fps => {
  const move = splitFlapMotion(), dt = 1/fps
  for (let i = 0; i < 16*fps; i++) {
    const now = i*dt, kick = Number(now % .5 < .1)
    const music = { ...song, now, dt, kick, bass: .62 + .14*Math.sin(17*now) }
    const reveal = now < 8 ? 0 : Math.min(1, (now-8)/4)
    const v = { ...knobs, drop: Number(i === 1), kick, reveal, intensity: 1.5, rate: 2, air: 1.5 }
    const { uAngles } = move(music, dt, 174, v, 1)
    expect(uAngles.every((a, j) => a >= 0 && a <= (j < 8 ? .36 : .651*Math.PI))).toBe(true)
    expect(uAngles.slice(8).filter(Boolean).length).toBeLessThanOrEqual(3)
  }
})

test.each([30, 60])('a breeze crosses the name before and throughout a drop without changing the peeks at %i Hz', fps => {
  const wind = splitFlapMotion(), still = splitFlapMotion(), dt = 1/fps
  const first = Array(8).fill(Infinity), moving = new Set<number>()
  let last = 3, gap = 0, group = 0
  for (let i = 0; i < 18*fps; i++) {
    const now = i*dt, kick = Number(now >= 2 && now % .5 < .1)
    const music = { ...song, now, dt, kick, bass: .65 + .1*Math.sin(12*now) }
    const v = { ...knobs, kick, hats: kick*.74, drop: Number(i === 2.5*fps) }
    const on = wind(music, dt, 120, v, 1)
    const off = still(music, dt, 120, { ...v, air: 0 }, 1)
    expect(on.uAngles.slice(8)).toEqual(off.uAngles.slice(8))
    expect(on.uPhase).toBe(off.uPhase)
    const top = on.uAngles.slice(0, 8)
    if (now < 2) top.forEach((a, j) => {
      if (a > .1) first[j] = Math.min(first[j], now)
    })
    if (now < 3) continue
    expect(on.uOpen).toBe(1)
    expect(off.uAngles.slice(0, 8).every(a => a === 0)).toBe(true)
    const raised = top.filter(a => a > .13).length
    top.forEach((a, j) => { if (a > .19) moving.add(j) })
    group = Math.max(group, raised)
    if (raised) last = now
    gap = Math.max(gap, now-last)
  }
  expect(first.every((t, i) => t < 2 && (!i || t > first[i-1]))).toBe(true)
  expect(moving.size).toBe(8)
  expect(group).toBeGreaterThan(1)
  expect(group).toBeLessThan(6)
  expect(gap).toBeLessThan(1.1)
})

test.each([30, 60])('pause, quiet audio and seeking leave the upper row seated at %i Hz', fps => {
  for (const state of ['pause', 'quiet', 'seek']) {
    const move = splitFlapMotion(), dt = 1/fps
    let peak = 0
    for (let i = 0; i <= 2*fps; i++) {
      const t = i*dt
      const now = t < 1 || state === 'quiet' ? t : state === 'seek' ? 60 : 1-dt
      const music = { ...song, now, dt, ...(t >= 1 && state === 'quiet' ? { bass: .04, energy: .03 } : {}) }
      const upper = move(music, dt, 120, knobs, 0).uAngles.slice(0, 8)
      if (t < 1) peak = Math.max(peak, ...upper)
      if (t === 2 || (state === 'seek' && t === 1)) expect(upper.every(a => a === 0)).toBe(true)
    }
    expect(peak).toBeGreaterThan(.12)
  }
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
