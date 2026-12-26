import { expect, test, vi } from 'vitest'
import { create, ran, stop, tick as ramp } from '../camera/points'
import { setPoints } from '../camera/users'
import { defaults } from '../doc'
import type { FrameInput } from '../frame'
import { faceCutsMotion } from './faceCutsMotion'

let generation = 1
const u = { uCrop: new Float32Array() } // the scene's last uniforms
vi.mock('../gl/engine', () => ({ fullscreenProgram: () => (now: object) => void Object.assign(u, now) }))
vi.mock('../camera/camera', async (real: () => Promise<object>) => ({ ...(await real()), clipStatus: () => ({ generation }) }))

test('one shutter group per accent, no rolls on held drums or during a portrait', () => {
  const step = faceCutsMotion()
  const tick = (cut = 0, reply = 0, build = 0, drop = 0, bass = 0) => step(.05, 150, cut, reply, build, drop, bass)
  const takes = () => tick().groups.map(g => g.take)
  for (let i = 0; i < 16; i++) tick(1)
  expect(takes()).toEqual([1, 0, 0, 0])
  tick(0, 1)
  expect(takes()).toEqual([1, 3, 0, 0])
  tick(0, 0, .3)
  expect(tick(0, 0, 0, 0, .9).trigger).toBe('bass return')
  for (let i = 0; i < 12; i++) tick(i % 2)
  expect(tick(0, 0, 0, 1)).toMatchObject({ trigger: '', join: 1 })
  expect(takes()).toEqual([1, 3, 0, 0])
  for (let i = 0; i < 60; i++) tick()
  expect(tick().join).toBe(0)
  expect(tick(0, 0, 0, 1).trigger).toBe('drop')
  for (let i = 0; i < 80; i++) expect(tick(0, 0, 0, 1).trigger).toBe('')
})

test('overlap follows only the second accepted shutter and releases even on a held hit', () => {
  const step = faceCutsMotion()
  const tick = (cut = 0) => step(.05, 150, cut, 0, 0, 0, 0).overlap
  expect(tick(1)).toBe(0)
  tick()
  expect(tick(1)).toBe(0) // too soon for a second edit
  for (let i = 0; i < 6; i++) expect(tick()).toBe(0)
  expect(tick(1)).toBe(0)
  expect(tick(1)).toBeGreaterThan(0)
  expect(tick(1)).toBe(1)
  for (let i = 0; i < 8; i++) tick(1)
  expect(tick()).toBe(0)
  tick(1)
  tick()
  expect(tick()).toBe(0)
})

test('tracked portraits need a lock, fade on loss and wait for a fresh accent on return', () => {
  const step = faceCutsMotion()
  const tick = (on: number, drop = 0, want = on === 1) => step(.05, 150, 0, 0, 0, drop, 0, { on, want })
  expect(tick(0, 1).trigger).toBe('')
  expect(tick(.75, 1, true).join).toBe(0)
  expect(tick(1, 1).trigger).toBe('') // the missed drop is not replayed
  tick(1)
  expect(tick(1, 1, false).trigger).toBe('') // waiting to ramp down
  tick(1)
  expect(tick(1, 1).trigger).toBe('drop')
  for (let i = 0; i < 12; i++) tick(1)
  expect(tick(1).join).toBe(1)
  expect(tick(.5).join).toBe(.5)
  expect(tick(0).join).toBe(0)
  expect(tick(1).join).toBe(0)
})

// plan_multicam_cp2.md S2.4. 600 frames: a drop, a bass return, a phrase, a lock that comes and goes, the tracker off and on.
function play(source?: number) {
  const step = faceCutsMotion(), out: number[] = []
  const at = (i: number, ...spans: number[][]) => spans.some(([a, b]) => i >= a && i < b)
  const seen = (i: number) => at(i, [20, 150], [170, 385], [420, 560])
  let on = 0
  for (let i = 0; i < 600; i++) {
    on = Math.max(0, Math.min(1, on + (seen(i - 3) ? .25 : -.25))) // the light gate starts a ramp 3 frames late
    const face = at(i, [200, 240]) ? undefined : { on, want: seen(i), last: at(i, [240, 250]) ? -Infinity : i }
    const m = step(i % 97 ? .05 : .1, [150, 174, 0, 90][i % 4], +(i % 12 < 2), +(i % 12 === 6),
      at(i, [100, 110]) ? .3 : 0, +at(i, [10, 12], [30, 32], [480, 482]), at(i, [112, 114]) ? .9 : .3, face, source)
    out.push(m.time, ['', 'drop', 'bass return', 'phrase'].indexOf(m.trigger), m.join, m.overlap, m.light, ...m.groups.flatMap(g => [g.at, g.take]))
  }
  return out
}

test('T06 one source, or none named: every value as before S2.4, bit for bit', () => {
  let digest = 2166136261
  for (const byte of new Uint8Array(new Float64Array(play()).buffer)) digest = Math.imul(digest ^ byte, 16777619)
  expect(digest >>> 0).toBe(791073773) // recorded at 7111ec1c, its light by the scene's own factor
  expect(play(7)).toEqual(play())
})

test.each(['gone', 'still up'])('T13 a new source, the old lock %s: full light and portraits until its first lock', old => {
  const s = create(), gate = { last: -Infinity }, step = faceCutsMotion()
  const lights = (ms: { light: number }[]) => [...new Set(ms.map(m => m.light))]
  let k = 0
  const run = (source: number, frames: number, seen: boolean, drop = -1) => Array.from({ length: frames }, (_, i) => {
    const t = k++ / 60
    if (k % 2) ran(s.face, seen, t)
    ramp(s, t, gate)
    const face = source === 2 && i >= 100 && i < 130 && !seen ? undefined : s.face // the tracker's switch, off and on
    return { ...step(1 / 60, 150, 0, 0, 0, +(i === drop), 0, face, source), on: s.face.on }
  })
  expect(lights(run(1, 60, false))).toEqual([.08]) // a new instance waits for its lock in the dark, as before
  expect(run(1, 90, true).at(-1)).toMatchObject({ on: 1, light: 1 })
  stop(s)
  if (old === 'gone') Object.assign(s.face, { on: 0, dir: 0 })
  else gate.last = k / 60 // another light run: the old lock may fall only .55 s later
  const wait = run(2, 240, false, 6)
  expect(wait[0].on).toBe(old === 'gone' ? 0 : 1)
  expect(wait.at(-1)!.on).toBe(0)
  expect(lights(wait)).toEqual([1])
  expect(wait[6].trigger).toBe('drop')
  expect(Math.max(...wait.map(m => m.join))).toBe(1)
  const lock = run(2, 90, true)
  expect(lock.at(-1)!.on).toBe(1)
  expect(lights(lock)).toEqual([1]) // no step where the lock takes over
  const lost = run(2, 90, false)
  expect(lost.at(-1)).toMatchObject({ on: 0, light: .08 })
  for (const m of lost) expect(m.light).toBe(.08 + .92 * m.on) // it dims by the ramp that the light gate started, by nothing else
})

test('T13 the scene: a new source brings all the light back, the same source does not', async () => {
  const { faceCuts } = await import('./faceCuts')
  setPoints(true)
  const node = faceCuts.create({} as WebGL2RenderingContext)
  const light = () => {
    node.draw({ dt: 1 / 60, sync: { bpm: 150 }, width: 1728, height: 1118 } as FrameInput, defaults(faceCuts))
    return u.uCrop.filter((_, i) => i % 4 === 3)
  }
  const dim = light()
  expect(light()).toEqual(dim)
  generation++
  const full = light()
  expect(full[2]).toBeCloseTo(1, 6) // the center strip's density
  full.forEach((x, i) => expect(dim[i]).toBeCloseTo(.08 * x, 6))
  node.dispose!()
  setPoints(false)
})

test('O7 the manual portrait reverses mid-join, survives silence and clears on lock loss', () => {
  const step = faceCutsMotion()
  let owned = false
  const tick = (action?: 'start' | 'release', on = 1, drop = +(action === 'start')) => {
    const hand = { action, owned, active: false, busy: false, reversible: false }
    const shot = step(.05, 150, 0, 0, 0, drop, 0, { on, want: on === 1 }, 1, hand)
    owned = hand.active
    return { ...shot, ...hand }
  }
  expect(tick('start', 0)).toMatchObject({ active: false, busy: false })
  tick()
  expect(tick('start')).toMatchObject({ active: true, busy: true, reversible: true })
  for (let i = 0; i < 4; i++) tick()
  const partial = tick().join
  expect(tick('release')).toMatchObject({ active: false, busy: true })
  expect(tick().join).toBeLessThan(partial)
  expect(tick('start').join).toBeLessThan(partial)
  for (let i = 0; i < 200; i++) tick()
  expect(tick()).toMatchObject({ join: 1, active: true, busy: true })
  expect(tick(undefined, .5).join).toBe(.5)
  expect(tick(undefined, 0)).toMatchObject({ join: 0, busy: false, active: false })
  expect(tick().join).toBe(0)
  expect(tick(undefined, 1, 1)).toMatchObject({ trigger: 'drop', active: false, busy: true })
  for (let i = 1; i <= 35; i++) expect(tick().busy).toBe(true)
  expect(tick().busy).toBe(false)
})
