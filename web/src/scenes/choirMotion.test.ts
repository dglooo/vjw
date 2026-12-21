import { expect, it } from 'vitest'
import { choirMotion } from './choirMotion'

function clock() {
  let now = 0
  return (dt: number) => {
    now += dt
    return { now, dt, kick: 0, bass: 0, energy: 0, silent: false }
  }
}

it('lifts before opening, latches a drop edge for the selected beats and needs a new edge', () => {
  const frame = choirMotion(), tick = clock()
  const step = (dt: number, drop = 1) => frame(tick(dt), dt, 120, drop, 8, 0, 1, 0, 0, 0)
  const first = step(.05)
  expect(first.lift).toBeGreaterThan(0)
  expect(first.eyes).toBe(0)
  expect(step(.2)).toMatchObject({ lift: 1, eyes: 1 })
  for (let i = 0; i < 15; i++) expect(step(.25).eyes).toBe(1)
  expect(step(.1).eyes).toBeLessThan(1)
  expect(step(.4).eyes).toBe(0)
  step(.1, 0)
  expect(step(.2).eyes).toBe(1)
})

it('slews manual reveal, respects motion rate and keeps dwell on the beat clock', () => {
  const frame = choirMotion(), tick = clock()
  const step = (dt: number, reveal: number, drop = 0) => frame(tick(dt), dt, 60, drop, 16, reveal, 0, 1, 1, 0)
  expect(step(.1, 1)).toMatchObject({ phase: 0, eyes: 0 })
  expect(step(1, 1).eyes).toBe(1)
  expect([...step(.1, 1).head]).toEqual([0, 0, 0])
  step(.01, 0, 1)
  for (let i = 0; i < 60; i++) expect(step(.25, 0).eyes).toBe(1)
  for (let i = 0; i < 7; i++) step(.25, 0)
  expect(step(.25, 0).lift).toBe(0)
})

// A 3D head at yaw .6, pitch .3 and clockwise roll .4 in a 16:9 frame.
function track(last: number, mirror = false, follow = 1) {
  const pts = new Float32Array(478 * 3)
  const { cos, sin } = Math
  const aspect = 16 / 9
  function point(i: number, x: number, y: number) {
    const u = x * cos(.6), v = y * cos(.3) + x * sin(.6) * sin(.3)
    pts.set([.55 + u * cos(.4) - v * sin(.4), .45 + (u * sin(.4) + v * cos(.4)) * aspect,
      x * sin(.6) * cos(.3) - y * sin(.3)], i*3)
  }
  point(33, -.1, 0)
  point(263, .1, 0)
  point(10, 0, -.12)
  point(152, 0, .18)
  const shapes = { mouth: 0, smile: 0, frown: 0, browDown: 0, pucker: 0 }
  return { face: { pts, on: 1, last }, mirror, follow, aspect, expression: 1, shapes }
}

it('keeps the same jaw and smile through rotation, mirroring, and a drop', () => {
  const frame = choirMotion(), tick = clock()
  const camera = track(0)
  const step = (t: number, drop: number) => frame(tick(.2), 0, 120, drop, 8, 0, 0, 0, 0, t, camera)
  camera.shapes.mouth = .45
  camera.shapes.smile = .74
  const [jaw, lift] = step(0, 0).muscles
  expect(jaw).toBeGreaterThan(.6)
  expect(lift).toBeGreaterThan(.85)
  camera.mirror = true
  camera.face.pts[152*3] = .55
  const held = step(.25, 1)
  expect(held.eyes).toBe(1)
  expect(held.head[0]).toBeLessThan(0)
  expect(held.muscles).toEqual(Float32Array.of(jaw, lift, 0, 0))
  camera.shapes = { mouth: 0, smile: 0, frown: .62, browDown: .85, pucker: 0 }
  camera.face.last = .75
  const pressed = step(.75, 0)
  expect(pressed.eyes).toBe(1)
  expect(pressed.muscles[0]).toBeCloseTo(0)
  expect(pressed.muscles[1]).toBeCloseTo(0)
  expect(pressed.muscles[2]).toBeGreaterThan(.8)
})

it('lets bass strengthen a performed bass face while keeping the performer in control', () => {
  const camera = track(0), tick = clock()
  const step = (bass: number) => choirMotion()(tick(.016), 0, 120, 0, 8, 0, 0, 0, bass, 0, camera).muscles
  expect([...step(1)]).toEqual([0, 0, 0, 0])
  camera.shapes.browDown = .85
  const brow = step(1)[2]
  expect(brow).toBeGreaterThan(0)
  expect(brow).toBeLessThan(.6)
  camera.shapes.frown = .7
  const quiet = step(0)[2]
  expect(quiet).toBeGreaterThan(brow)
  expect(step(1)[2]).toBeGreaterThan(quiet)
  expect(step(1)[2] - quiet).toBeLessThan(.2)
  camera.shapes.smile = 1
  expect([...step(1)]).toEqual([0, 1, 0, 0])
  camera.shapes.smile = 0
  camera.shapes.pucker = .95
  expect([...step(1)]).toEqual([0, 0, 0, 1])
  camera.shapes.pucker = 0
  camera.expression = 0
  expect([...step(1)]).toEqual([0, 0, 0, 0])
  camera.expression = 1
  camera.face.on = 0
  expect([...step(1)]).toEqual([0, 0, 0, 0])
})

it('keeps a pressed mouth broad through moderate lip tension and higher expression settings', () => {
  const camera = track(0), tick = clock()
  camera.shapes = { mouth: .035, smile: .025, frown: .56, browDown: .32, pucker: .29 }
  let last = 0
  for (const amount of [.5, 1, 1.5, 2]) {
    camera.expression = amount
    const [, , press, kiss] = choirMotion()(tick(.016), 0, 120, 0, 8, 0, 0, 0, .6, 0, camera).muscles
    expect(press).toBeGreaterThanOrEqual(last)
    if (amount >= 1) {
      expect(press).toBeGreaterThan(.9)
      expect(kiss).toBe(0)
    }
    last = press
  }
})

it('filters resting noise, scales pucker and releases all muscles on loss', () => {
  const frame = choirMotion(), tick = clock()
  const camera = track(0)
  const step = (t: number) => frame(tick(.033), 0, 120, 0, 8, 0, 0, 0, 0, t, camera).muscles
  camera.shapes = { mouth: .02, smile: .04, frown: .01, browDown: .05, pucker: .08 }
  expect([...step(0)]).toEqual([0, 0, 0, 0])
  camera.shapes.pucker = .6
  camera.expression = 0
  expect(step(.12)[3]).toBe(0)
  camera.expression = .5
  expect(step(.45)[3]).toBeCloseTo(.357)
  expect(step(1.3)[3]).toBeCloseTo(0)
})

it('keeps following through the drop with the wave frozen, mirroring yaw and roll only', () => {
  const frame = choirMotion(), tick = clock()
  const pose = frame(tick(.1), 0, 120, 0, 8, 0, 0, 1, 1, 1, track(1))
  const [yaw, pitch, roll] = pose.head
  expect(yaw).toBeCloseTo(.87)
  expect(pitch).toBeCloseTo(.354)
  expect(roll).toBeCloseTo(-.448)
  const open = frame(tick(.2), 0, 120, 1, 8, 0, 0, 1, 1, 1.2, track(1.2))
  expect(open.eyes).toBe(1)
  expect(open.head[0]).toBeCloseTo(yaw)
  const held = frame(tick(.4), 0, 120, 0, 8, 0, 0, 1, 1, 1.6, track(1.6, true, .5))
  expect(held.eyes).toBe(1)
  expect(held.head[0]).toBeCloseTo(-yaw / 2)
  expect(held.head[1]).toBeCloseTo(pitch / 2)
  expect(held.head[2]).toBeCloseTo(-roll / 2)
})

it('holds a brief miss, eases out on loss and reacquires without snapping', () => {
  const frame = choirMotion(), tick = clock()
  const yaw = (now: number, camera?: ReturnType<typeof track>) =>
    frame(tick(.016), .016, 120, 0, 8, 0, 1, 0, 0, now, camera).head[0]
  const waiting = track(0)
  waiting.face.on = 0
  expect(yaw(0, waiting)).toBe(0)
  const camera = track(1)
  expect(yaw(1, camera)).toBeCloseTo(.87)
  expect(yaw(1.1, camera)).toBeCloseTo(.87)
  expect(yaw(1.49, camera)).toBeCloseTo(.87)
  expect(yaw(1.51, camera)).toBeGreaterThan(.6)
  expect(yaw(2.3, camera)).toBeCloseTo(0)
  const next = yaw(2.316, track(2.316))
  expect(next).toBeGreaterThan(.1)
  expect(next).toBeLessThan(.5)
  expect(yaw(2.6, track(2.6))).toBeCloseTo(.87)
  expect(yaw(3.5)).toBeCloseTo(0)
  expect(yaw(4, track(4, false, 0))).toBeCloseTo(0)
})
