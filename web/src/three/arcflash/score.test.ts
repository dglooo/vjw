import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { PEAK, score } from './score'
import { COPPER, shoot, STEEL } from './shots'
import { bolts, LAMPS, MOST, STRIDE, type Form, type Place } from './tree'

const BPM = 120, HZ = 60

function film(admit = () => true) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (hit: { build?: number; silent?: boolean } = {}, action?: ManualDrop['action']) => {
    const now = ++i / HZ, beat = now * BPM / 60, kick = hit.silent ? 0 : +(beat % 2 < .2), snare = hit.silent ? 0 : +((beat + 1) % 2 < .2), silent = !!hit.silent
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / HZ, kick, bass: silent ? 0 : .7, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick, bass: .7, sub: .7, subBody: .7, hats: 0 })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { kick, snare, hats: 0, bass: .7, build: hit.build ?? 0, pace: 1, force: 1 }, hand, { time: now, admit })
    owned = hand.active
    return take
  }
}

test('before the drop nothing strikes: the spheres close in and a thread stops short of the metal', () => {
  const frame = film(() => { throw Error('no light to ask for') }), reach: number[] = []
  let t = frame()
  for (let i = 0; i < 4 * HZ; i++) {
    t = frame()
    expect([t.struck, t.light]).toEqual([false, 0])
  }
  const open = t.gap
  for (let i = 0; i < 6 * HZ; i++) {
    t = frame({ build: .2 + .8 * i / (6 * HZ) })
    expect(t.struck).toBe(false)
    expect(t.light).toBeLessThan(.04)
    if (t.tense) reach.push(t.front)
  }
  expect(t.setup).toBe('thread')
  expect(t.gap).toBeLessThan(.5 * open)
  expect(t.grain.uTremble).toBeGreaterThan(1)
  expect(Math.max(...reach)).toBeGreaterThan(.7)
  expect(Math.max(...reach)).toBeLessThan(.9)
  // It feels its way in steps, draws back and tries again.
  const moves = reach.map((x, i) => i ? x - reach[i - 1] : 0).filter(d => Math.abs(d) > .02)
  expect(moves.length).toBeLessThan(.15 * reach.length)
  expect(moves.filter(d => d < 0).length).toBeGreaterThan(2)
})

test('D strikes on the next frame, once a phrase after that, each time in another form, and always asks the budget', () => {
  let asked = 0
  const frame = film(() => !!++asked)
  for (let i = 0; i < 3 * HZ; i++) frame()
  frame({}, 'start')
  const first = frame(), forms: Form[] = [first.form], peaks: number[] = []
  expect([first.on, first.burst, first.form, first.paid]).toEqual([true, true, 'strike', true])
  let light = first.light, seed = first.seed
  for (let i = 0; i < 22 * HZ; i++) {
    const t = frame()
    if (t.age === 0) {
      expect(t.cut).toBe(true)
      expect(t.seed).toBe(++seed)
      forms.push(t.form)
      peaks.push(t.light / PEAK[t.form])
    } else expect(t.light - light).toBeLessThan(.06) // between two strikes the light only sinks or breathes
    light = t.light
  }
  expect(forms.slice(0, 5)).toEqual(['strike', 'crown', 'lens', 'web', 'channel'])
  expect(asked).toBe(forms.length - 1) // the drop input has paid for the first
  for (const p of peaks) expect(p).toBeGreaterThan(.9)
})

test('a strike that the budget refuses comes without a burst', () => {
  const frame = film(() => false)
  for (let i = 0; i < 3 * HZ; i++) frame()
  frame({}, 'start')
  let light = 1, dark = 0
  for (let i = 0; i < 12 * HZ; i++) {
    const t = frame()
    if (i > HZ) {
      expect(t.light - light).toBeLessThan(.06)
      dark += +(t.light < .1)
    }
    light = t.light
  }
  expect(dark).toBeLessThan(3 * HZ)
})

test('on release the last bolt breaks, the iron falls and finds its order', () => {
  const frame = film()
  for (let i = 0; i < 3 * HZ; i++) frame()
  frame({}, 'start')
  for (let i = 0; i < 6 * HZ; i++) frame()
  const { form, seed } = frame()
  frame({}, 'release')
  let loose = 0, light = 1, t = frame()
  for (let i = 0; i < 6 * HZ; i++, t = frame()) {
    expect([t.on, t.form, t.seed]).toEqual([false, form, seed]) // it breaks as it stood, it is not drawn anew
    expect(t.light).toBeLessThanOrEqual(light)
    light = t.light
    loose = Math.max(loose, t.grain.uLoose)
  }
  expect([light, t.struck, t.grain.uLoose]).toEqual([0, false, 0])
  expect(loose).toBeGreaterThan(.95)
})

test('a build right after the release waits until the broken bolt has fallen', () => {
  const frame = film()
  for (let i = 0; i < 3 * HZ; i++) frame()
  frame({}, 'start')
  for (let i = 0; i < 6 * HZ; i++) frame()
  const { form, seed } = frame()
  frame({}, 'release')
  let t = frame({ build: .9 }), falling = 0
  for (let i = 0; i < 6 * HZ; i++, t = frame({ build: .9 })) if (t.struck) {
    falling++
    expect([t.form, t.path, t.setup === 'thread', t.thread]).toEqual([form, seed, false, 0])
  }
  expect(falling).toBeGreaterThan(HZ)
  expect([t.setup, t.form]).toEqual(['thread', 'strike'])
})

test('without a single drum the cloud still breathes', () => {
  const frame = film(), grip: number[] = []
  for (let i = 0; i < 8 * HZ; i++) grip.push(frame({ silent: true }).grain.uGrip)
  expect(Math.max(...grip) - Math.min(...grip)).toBeGreaterThan(.2)
})

test('a bolt is one connected path from metal to metal, and the same seed gives the same bolt', () => {
  const tree = bolts(), a = -.86 - COPPER, b = .86 + STEEL
  for (const form of ['strike', 'crown', 'lens', 'web', 'channel'] as const) {
    const { eye, at } = shoot(form, 0, 0, 1, 1.72), place: Place = { a, b, eye, ahead: [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]], side: 1 }
    const count = tree.draw(form, 7, place), one = tree.data.slice(0, count * STRIDE), lamps = tree.lamps.slice()
    expect(count).toBeGreaterThan(400)
    expect(count).toBeLessThan(MOST)
    expect([...one, ...lamps].every(Number.isFinite)).toBe(true)
    expect(lamps.filter((_, i) => i % 4 === 3).reduce((s, w) => s + w, 0)).toBeCloseTo(2) // both ends of eight lamps carry the share
    // Every step begins where one of the others has passed, or on the metal.
    const key = (i: number) => [0, 1, 2].map(k => one[i + k].toFixed(3)).join(), known = new Set<string>()
    for (let i = 0; i < one.length; i += STRIDE) known.add(key(i + 4)).add(key(i))
    for (let i = 0; i < one.length; i += STRIDE) {
      const [x, y, z] = one.slice(i, i + 3), metal = Math.min(Math.abs(Math.hypot(x - a, y, z) - COPPER), Math.abs(Math.hypot(x - b, y, z) - STEEL)) < .02
      expect(metal || known.has(key(i))).toBe(true)
    }
    expect(tree.draw(form, 7, place)).toBe(count)
    expect(tree.data.slice(0, count * STRIDE)).toEqual(one)
    tree.draw(form, 8, place)
    expect(tree.data.slice(0, 60)).not.toEqual(one.slice(0, 60))
  }
  expect(LAMPS * 8).toBe(tree.lamps.length)
})
