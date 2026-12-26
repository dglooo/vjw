import { expect, test, vi } from 'vitest'
import { cam, pts } from '../camera/camera'
import { setPoints } from '../camera/users'
import { defaults } from '../doc'
import type { FrameInput, ManualDrop } from '../frame'
import type { NativeDef } from '../gl/scene'
import { alterEgo } from './alterEgo'
import { echoSkin } from './echoSkin'
import { bust } from './echoSkinBust'
import { echoMotion, facePose } from './echoSkinMotion'

let generation = 1, stream = 'a' // the camera angle on air and its device's stream
const u: Record<string, unknown> = {} // the scene's last uniforms
vi.mock('../gl/engine', () => ({
  program: () => ({}), fullscreenProgram: () => () => {}, renderTarget: () => ({ attachments: [{}], fit() {} }),
}))
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), bindFramebufferInfo() {}, setUniforms: (_: object, now: object) => void Object.assign(u, now) }))
vi.mock('../camera/camera', async (real: () => Promise<object>) => ({
  ...(await real()), clipStatus: () => ({ generation }), video: { get srcObject() { return { id: stream } } },
}))

test('both loft densities have finite samples and usable normals', () => {
  for (const tile of [false, true]) {
    const data = bust(tile)
    expect(data.every(Number.isFinite)).toBe(true)
    let min = Infinity
    for (let i = 4; i < data.length; i += 8) min = Math.min(min, Math.hypot(data[i], data[i+1], data[i+2]))
    expect(min).toBeGreaterThan(0)
  }
})

test('iris space preserves the raw crop and mirrors only the sideways gesture', () => {
  const p = new Float32Array(478 * 3)
  p.set([.45,.4], 468*3)
  p.set([.55,.4], 473*3)
  p.set([.52,.45], 1*3)
  const direct = facePose(p, 1, false, .4)
  const mirrored = facePose(p, 1, true, .4)
  expect(mirrored.crop).toEqual(direct.crop)
  expect(direct.pose[0]).toBeCloseTo(.44)
  expect(mirrored.pose[0]).toBeCloseTo(-.44)
  expect(mirrored.pose[2]).toBeCloseTo(.64)
})

test('the echo repeats the actual smoothed gesture two beats later across tempo changes and ring wraps', () => {
  const step = echoMotion()
  const poses = Array.from({ length: 661 }, (_, frame) =>
    step(frame / 60, frame <= 600 ? 60 : 120, 0, 'clip', Array(8).fill(Math.sin(frame / 21)), 1))
  // At 10.5 s the preceding beats took one second, then half a second.
  for (const [current, previous] of [[600,480],[630,540],[660,600]]) {
    expect(poses[current].echo[0]).toBeCloseTo(poses[previous].live[0], 6)
  }
})

test('source changes and clock discontinuities discard the previous gesture immediately', () => {
  const step = echoMotion()
  step(5, 120, 0, 'first', Array(8).fill(1), 1)
  for (const [time, source] of [[5.1,'second'], [0,'second'], [8,'second'], [8.1,null]] as const) {
    const { echo, live } = step(time, 120, 0, source)
    expect(echo).toEqual(live)
  }
})

test('one sustained gated drop sends one wave and leaves the colours exchanged', () => {
  const step = echoMotion()
  const poses = Array.from({ length: 241 }, (_, i) => step(900 + i / 60, 120, i < 232 || i === 240 ? 1 : 0, null))
  expect(poses[0].swap).toBe(0)
  expect(poses[30].surge).toBe(1)
  expect(poses[150].surge).toBe(0)
  expect(poses[210].swap).toBe(1)
  expect(poses[240].swap).toBe(1)
  expect(step(904.5, 120, 0, null).surge).toBe(1)
  for (let i = 1; i < poses.length; i++) {
    const d = (poses[i].travel - poses[i-1].travel + 1) % 1
    expect(d).toBeLessThan(.012)
  }
})

test.each([8, 300])('O7 D releases the current surge on frame %i while the portraits exchange once', release => {
  const motion = echoMotion()
  let owned = false
  const tick = (i: number, action?: ManualDrop['action'], reset = false) => {
    const hand = { action, owned, reset, active: false, busy: false, reversible: false }
    const pose = motion(i / 30, 120, +(action === 'start'), 'camera', Array(8).fill(i / 300), 1, .25, i / 120, 1, hand)
    owned = hand.active
    return { ...pose, active: hand.active, busy: hand.busy }
  }
  let pose = tick(0, 'start')
  for (let i = 1; i < release; i++) pose = tick(i)
  expect(pose).toMatchObject({ active: true, busy: true })
  if (release === 300) {
    expect(pose).toMatchObject({ swap: 1, surge: 1 })
    expect(pose.live[0]).toBeGreaterThan(pose.echo[0])
    expect(pose.echo[0]).toBeGreaterThan(.8)
  } else expect(pose.surge).toBeLessThan(1)
  const exit = tick(release, 'release')
  expect(exit).toMatchObject({ active: false, busy: true, surge: pose.surge })
  expect(tick(release + 1).surge).toBeLessThan(exit.surge)
  for (let i = release + 2; i <= release + 100; i++) pose = tick(i)
  expect(pose).toMatchObject({ swap: 1, surge: 0, busy: false })
  tick(release + 101, 'start')
  expect(tick(release + 102, undefined, true)).toMatchObject({ active: false, busy: false, surge: 0 })
})

test('LC-T2 FX slows the exchange, preserving captured gesture history and the drop guard', () => {
  const normal = echoMotion(), slow = echoMotion()
  for (let i = 0; i <= 200; i++) {
    const t = i / 60, pose = Array(8).fill(Math.sin(t)), drop = +(i % 100 === 0)
    const a = normal(t, 120, drop, 'clip', pose, 1)
    const b = slow(t, 120, drop, 'clip', pose, 1, .25, .25 * t)
    expect(b.echo[0]).toBeCloseTo(a.echo[0], 6)
    expect(b.surge).toBe(a.surge)
    if (i === 60) expect(b.swap).toBeLessThan(a.swap)
    if (i === 185) expect(b.swap).toBe(1)
  }
})

// plan_multicam_cp2.md S2.5. 600 frames: three drops, six tempos, a face that comes and goes, FX speed, then the picture
// and the points off and on, a seek back and a stall. The ring wraps before its first restart.
function play(cut?: number) {
  const step = echoMotion(), out: number[] = []
  const at = (i: number, a: number, b: number) => i >= a && i < b
  let t = 3, fx = 3
  for (let i = 0; i < 600; i++) {
    const pace = at(i, 150, 210) ? .25 : 1, dt = i === 430 ? -1 : i === 520 ? .8 : i % 10 ? 1 / 60 : .004
    t += dt
    fx += dt * pace
    const follow = at(i, 20, 120) ? Math.min(1, (i - 20) / 12) : at(i, 170, 330) || i >= 400 ? .8 : 0
    const m = step(t, [150, 174, 0, 90, 300, 40][Math.floor(i / 100)], at(i, 40, 50) || at(i, 230, 300) || i >= 560 ? 1 : .2,
      at(i, 330, 345) ? null : at(i, 370, 380) ? '0' : '1', follow ? Array.from({ length: 8 }, (_, j) => Math.sin(i / 21 + j)) : undefined,
      follow, pace, fx, cut)
    out.push(...m.live, ...m.echo, m.swap, m.surge, m.travel)
  }
  return out
}

test('T06 one angle, or none named: every value as before S2.5', () => {
  let digest = 2166136261
  for (const byte of new Uint8Array(new Float32Array(play()).buffer)) digest = Math.imul(digest ^ byte, 16777619) // as the shader gets them
  expect(digest >>> 0).toBe(1780599896) // recorded at 6b130241
  expect(play(7)).toEqual(play())
})

test.each([.1, .3, .6, .9])('T17 a take %s s after a drop: one exchange plays on, no pose of the old angle comes back', after => {
  const run = (take: number) => {
    const step = echoMotion()
    return Array.from({ length: 840 }, (_, i) => // the drop's input falls with a time constant of 1 s
      step(i / 120, 150, i < 240 ? 0 : Math.exp(2 - i / 120), '1', Array(8).fill(i < take ? 2 : -2), 1, 1, i / 120, i < take ? 1 : 2))
  }
  const cut = 241 + Math.round(120 * after), poses = run(cut) // at 120 Hz every other frame takes no sample: this one too
  const music = (ms: typeof poses) => ms.map(m => [m.swap, m.surge, m.travel])
  expect(music(poses)).toEqual(music(run(Infinity)))
  const steps = poses.slice(1).map((m, i) => m.swap - poses[i].swap)
  expect([poses[0].swap, poses[839].swap, Math.min(...steps)]).toEqual([0, 1, 0])
  expect(Math.max(...steps)).toBeLessThan(.1)
  expect(poses[cut - 1].echo[0]).toBeCloseTo(2)
  expect(poses[cut].echo).toEqual(poses[cut].live)
  expect(Math.max(...poses.slice(cut).flatMap(m => m.echo))).toBeLessThan(0)
})

// One pass of a scene over a drop at frame 60. At frame `take` another angle comes on air, from the stream `next`.
const gl = new Proxy({}, { get: () => () => ({}) }) as WebGL2RenderingContext
function pass(def: NativeDef, take: number, next: string, tracker = true) {
  generation = 1
  stream = 'a'
  setPoints(tracker)
  Object.assign(cam, { live: true, w: 1280, h: 720 })
  const node = def.create(gl)
  const frames = Array.from({ length: 300 }, (_, i) => {
    if (i === take) [generation, stream] = [2, next]
    const points = new Float32Array(478 * 3)
    points.set([.45, .4], 468 * 3)
    points.set([.55, .4], 473 * 3)
    points.set([i < take ? .52 : .48, .45], 3) // the nose: this head turns one way, the next angle's the other
    Object.assign(pts.face, { pts: points, on: 1, last: performance.now() / 1000 })
    const time = i / 60, level = { bass: 1, mid: 1, treb: 1 }
    node.draw({ dt: 1 / 60, time, audioNow: time, width: 1728, height: 1118, hdr: true, sync: { bpm: 150 }, energy: { level, att: level } } as unknown as FrameInput,
      { ...defaults(def), drop: i < 60 ? 0 : Math.exp(1 - time) })
    const pose = u.uPose as number[], half = pose.length / 2
    return { live: pose.slice(0, half), echo: pose.slice(half), music: [u.uSwap, u.uSurge, u.uTravel, u.uTurn] }
  })
  node.dispose!()
  setPoints(false)
  return frames
}
const fsId = 'node:fs' // no node types in the app's tsconfig
const loadHead = async () => {
  const { readFileSync } = await import(/* @vite-ignore */ fsId)
  vi.stubGlobal('fetch', async () => new Response(readFileSync('public/vs3/visage/head.bin')))
  await alterEgo.warm!()
}

test.each([
  ['Echo Skin', 'another device', 'b', echoSkin], ['Echo Skin', 'another crop of the device', 'a', echoSkin],
  ['Alter Ego', 'another device', 'b', alterEgo], ['Alter Ego', 'another crop of the device', 'a', alterEgo],
])('T17 %s, a take to %s: the drop plays on, the old head is gone', async (_, _angle, next, def) => {
  await loadHead()
  const poses = pass(def, 78, next)
  expect(poses.map(m => m.music)).toEqual(pass(def, Infinity, 'a').map(m => m.music))
  expect(poses[77].echo[0]).toBeGreaterThan(.4)
  expect(poses[78].echo).toEqual(poses[78].live)
  for (const m of poses.slice(78)) expect(m.echo[0]).toBeLessThan(-.4)
})

test.each([['Echo Skin', echoSkin], ['Alter Ego', alterEgo]])('%s with the tracker off: a take leaves both heads and the drop alone', async (_, def) => {
  await loadHead()
  expect(pass(def, 78, 'b', false)).toEqual(pass(def, Infinity, 'a', false))
})

test('O7 Echo Skin protects the last slow exchange sample after the wave has ended', () => {
  const motion = echoMotion()
  const hand = { action: undefined, owned: false, active: false, busy: false, reversible: false }
  for (let i = 0; i <= 12; i++) {
    hand.busy = false
    const pose = motion(i / 4, 120, +(i === 0), null, undefined, 0, .25, i / 4, undefined, hand)
    expect(hand.busy).toBe(i < 12)
    expect(hand.active).toBe(false)
    if (i >= 8) expect(pose.surge).toBe(0)
  }
})
