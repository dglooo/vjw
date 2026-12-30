import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import rindGlsl from './rind.glsl?raw'
import { score } from './score'
import { shoot, tall, type Setup } from './shots'

const BPM = 120, HZ = 60

function film() {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (hit: { build?: number; silent?: boolean } = {}, action?: ManualDrop['action']) => {
    const now = ++i / HZ, beat = now * BPM / 60, kick = hit.silent ? 0 : +(beat % 2 < .2), silent = !!hit.silent
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / HZ, kick, bass: silent ? 0 : .7, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick, bass: .7, sub: .7, subBody: .7, hats: 0 })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { kick, snare: 0, hats: 0, bass: .7, build: hit.build ?? 0, pace: 1, force: 1 }, hand)
    owned = hand.active
    return { ...take, blows: take.blows.slice() }
  }
}

test('in the build the cracks close step by step and the light sinks, until one seam is left', () => {
  const frame = film(), reach: number[] = []
  for (let i = 0; i < 4 * HZ; i++) frame()
  const open = frame()
  let t = open
  for (let i = 0; i < 4 * HZ; i++) {
    t = frame({ build: .2 + .8 * i / (4 * HZ) })
    if (t.tense) reach.push(t.bark.uShut)
  }
  expect(t.setup).toBe('lid')
  for (let i = 1; i < reach.length; i++) expect(reach[i]).toBeLessThanOrEqual(reach[i - 1])
  // It stands still for most of the time and closes on the half beats.
  expect(reach.filter((x, i) => i && reach[i - 1] - x > .02).length).toBeLessThan(.5 * reach.length)
  expect(t.bark.uShut).toBeLessThan(0)
  expect(t.bark.uMain).toBeLessThan(.03)
  expect(t.bark.uHair).toBeGreaterThan(.2)
  expect(t.glow).toBeLessThan(.2 * open.glow)
})

test('D opens it on the next frame, the lens falls in, every phrase is another shot, and the release heals it', () => {
  const frame = film()
  for (let i = 0; i < 3 * HZ; i++) frame()
  frame({}, 'start')
  const first = frame()
  expect([first.on, first.burst, first.setup]).toEqual([true, true, 'fall'])
  let last = first, eye = 0
  const cuts: Setup[] = []
  for (let i = 0; i < 24 * HZ; i++) {
    const t = frame()
    expect(t.on).toBe(true)
    if (t.birth < .5) expect(t.bark.uEye).toBeGreaterThan(eye) // one rise
    else expect(t.bark.uEye).toBeGreaterThan(1) // it gulps, it does not blink
    eye = t.bark.uEye
    if (t.cut) cuts.push(t.setup)
    last = t
  }
  expect(last.fallen).toBeGreaterThan(20)
  expect(cuts.length).toBeGreaterThan(4)
  cuts.reduce((a, b) => { expect(b).not.toBe(a); return b })
  frame({}, 'release')
  for (last = frame(); last.bark.uEye > 0; last = frame()) expect([last.on, last.setup]).toEqual([false, 'heal'])
  expect(last.setup).toBe('canyon')
})

test('without a single drum the bark still moves', () => {
  const frame = film()
  let struck = 0, was = frame({ silent: true }).blows
  for (let i = 0; i < 8 * HZ; i++) {
    const { blows } = frame({ silent: true })
    for (let k = 0; k < 4; k++) struck += +(blows[4 * k + 3] > 0 && (blows[4 * k + 2] < was[4 * k + 2] || !was[4 * k + 3]))
    was = blows
  }
  expect(struck).toBeGreaterThan(3)
})

test('the lens keeps out of the wood and the wide angle fits a tall stage', () => {
  // The hollow winds in the shader exactly as the lens follows it here.
  expect(rindGlsl).toContain('return vec2(2.3*sin(s*.19),1.9*sin(s*.14+.4)-.74)*smoothstep(3.,10.,s);')
  for (const setup of ['throat', 'fall'] as const) for (let fallen = 6; fallen < 60; fallen += .5) for (const orbit of [-1.1, 0, 1.1]) {
    const { eye } = shoot(setup, .5, orbit, 1, fallen), s = -eye[1] - 2.4, k = Math.min(1, Math.max(0, (s - 3) / 7)), e = k * k * (3 - 2 * k)
    expect(Math.hypot(eye[0] - 2.3 * Math.sin(s * .19) * e, eye[2] - (1.9 * Math.sin(s * .14 + .4) - .74) * e)).toBeLessThan(2.4)
  }
  expect(tall(40, 16 / 9)).toBe(40)
  expect(tall(40, .5)).toBeGreaterThan(50)
})
