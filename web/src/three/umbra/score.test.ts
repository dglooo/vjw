import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { BONES, HEAD, place, pose as bend } from '../twice/skeleton'
import { boughs, inView, TREES, wood } from './pine'
import { BROW, type Body } from './play'
import { score, type Take } from './score'
import { shoot, type Setup } from './shots'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }

function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: v.bass, energy: .7, silent: false, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const t = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1, orbit: 1 }, hand)
    owned = hand.active
    return { ...t, now, active: hand.active, wet: t.rings.map(r => ({ ...r })) }
  }
  /** Seconds of a plain beat: the kick on 1 and 3, the snare on 2 and 4. */
  const play = (seconds: number, more: Partial<typeof quiet> = {}, back = 1) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frame({ kick: +(beat < .1), snare: +(beat >= back && beat < back + .1), ...more })
  })
  return { frame, play }
}
const far = (a: Body, b: Body) => a.pose.reduce((n, x, i) => n + Math.abs(x - b.pose[i]), 0)
const dark = (t: Take) => t.lights.map(l => l.dark)
const forehead = (b: Body) => {
  const bones = new Float32Array(12 * BONES), a = b.yaw * Math.PI / 180
  bend(b.pose, bones)
  const [x, y, z] = place(bones, 12 * HEAD, BROW).map(q => q * b.size)
  return [b.at[0] + Math.cos(a) * x + Math.sin(a) * z, b.at[1] + y, b.at[2] + Math.cos(a) * z - Math.sin(a) * x]
}

test.each([{}, { kick: 0 }])('a weight goes through the bodies and rings the water, also where no kick is detected', drums => {
  const takes = film().play(6, drums), hits = takes.filter((t, i) => i && t.bodies[0].force > takes[i - 1].bodies[0].force)
  expect(hits.length).toBeGreaterThan(3)
  for (const t of hits) expect(t.now % 1).toBeLessThan(.06) // beats 1 and 3
  expect(Math.max(...takes.map(t => t.wet.filter(r => r.force > 0 && r.age > 0 && r.age < 3).length))).toBeGreaterThan(2)
  const knees = takes.map(t => t.bodies[0].pose[31])
  expect(Math.max(...knees) - Math.min(...knees)).toBeGreaterThan(5)
})

test('a snare holds one of them while the others go on; its shadow is pulled aside and glides back', () => {
  const takes = film().play(5), from = takes.findIndex((t, i) => i > 60 && t.lights.some(l => Math.abs(l.pull) > .05))
  const which = takes[from].lights.findIndex(l => Math.abs(l.pull) > .05), pull = takes.slice(from, from + 90).map(t => Math.abs(t.lights[which].pull))
  expect(Math.max(...pull)).toBeGreaterThan(.36)
  expect(Math.min(...pull.slice(60))).toBeLessThan(.05)
  for (const t of takes) expect(t.lights.filter(l => Math.abs(l.pull) > .3).length).toBeLessThan(t.lights.length)
  pull.slice(1).forEach((p, i) => expect(Math.abs(p - pull[i])).toBeLessThan(.1)) // it glides, it never jumps
})

test('two who meet touch with their foreheads, whatever they do', () => {
  const pairs = film().play(24).filter(t => t.setup === 'pond' || t.setup === 'hero').map(t => {
    const i = t.setup === 'pond' ? 0 : 1, [a, b] = [forehead(t.bodies[i]), forehead(t.bodies[i + 1])]
    return Math.hypot(...a.map((x, k) => x - b[k])) / t.bodies[i].size
  })
  expect(pairs.length).toBeGreaterThan(300)
  expect(Math.max(...pairs)).toBeLessThan(.09) // of their size: less than half a face
})

test('a build empties the wood one after another, and D brings all of them back as one', () => {
  const { frame, play } = film()
  play(3)
  const build = play(8, { build: 1 }), gone = [0, 1, 2].map(i => build.findIndex(t => t.setup === 'last' && dark(t)[i] < .01))
  gone.forEach((g, i) => expect(g).toBeGreaterThan(i ? gone[i - 1] : 0))
  expect(Math.max(...dark(build.at(-1)!))).toBeLessThan(.01)
  const steps = build.slice(-300).flatMap(t => t.wet.filter(r => r.age === 0 && r.force > 1).map(r => r.at[1])) // something walks towards the lens
  expect(steps.length).toBeGreaterThan(3)
  steps.slice(1).forEach((z, i) => expect(z).toBeGreaterThan(steps[i]))
  frame({ build: 1 }, 'start')
  const open = play(3)
  expect(open[0]).toMatchObject({ burst: true, setup: 'rise', cut: true, active: true, shut: 0 })
  expect(open[0].bodies).toHaveLength(5)
  expect(Math.min(...dark(open[0]))).toBeGreaterThan(.8) // the first frame has him and those who run into him
  expect(open[0].bodies[0].size).toBeGreaterThan(3 * open[0].bodies[1].size)
  const last = open.filter(t => t.setup === 'rise').at(-1)!
  expect(dark(last)[1]).toBeLessThan(.01)
  expect(dark(last)[0]).toBeGreaterThan(.9)
  expect(open[0].bodies[0].at[1]).toBeLessThan(-.5 * open[0].bodies[0].size) // up out of the water
  expect(Math.abs(last.bodies[0].at[1])).toBeLessThan(.1 * last.bodies[0].size)
})

test('the hold shows another meeting on every phrase; the release splits him, and the wood goes on', () => {
  const { frame, play } = film()
  play(3)
  frame({}, 'start')
  const open = play(25), cuts = open.filter(t => t.cut).map(t => t.setup)
  expect(new Set(cuts).size).toBe(6)
  cuts.slice(1).forEach((s, i) => expect(s).not.toBe(cuts[i]))
  expect(open.at(-1)!.active).toBe(true)
  frame({}, 'release')
  const back = play(7), home = back.filter(t => t.setup === 'home')
  expect(back[0]).toMatchObject({ setup: 'home', active: false })
  expect(dark(home[0])[0]).toBeGreaterThan(.8)
  expect(dark(home.at(-1)!)[0]).toBeLessThan(.1)
  expect(dark(home.at(-1)!)[1]).toBeGreaterThan(.9)
  expect(back.at(-1)!.setup).not.toBe('home')
})

test('a build right after a release still empties the wood', () => {
  const { frame, play } = film()
  play(3)
  frame({}, 'start')
  play(6)
  frame({}, 'release')
  const end = play(15, { build: 1 }).at(-1)!
  expect(end.setup).toBe('last')
  expect(Math.max(...dark(end))).toBeLessThan(.01)
})

test('a build that stops for a bar and goes on does not start again, unless the drums were back in between', () => {
  const again = (between: Partial<typeof quiet>) => {
    const { play } = film(), silence = { kick: 0, bass: 0 }
    play(3)
    play(10, { ...silence, build: 1 })
    while (play(1 / 60, silence)[0].setup === 'last') { /* the tension runs out */ }
    play(1, between)
    return play(3, { ...silence, build: 1 }).find(t => t.setup === 'last')!
  }
  expect(again({ kick: 0, bass: 0 }).wait).toBeGreaterThan(6)
  expect(dark(again({ kick: 0, bass: 0 }))[0]).toBeLessThan(.01)
  expect(again({ bass: 1 }).wait).toBeLessThan(1)
})

test('a breakdown empties the wood before anything announces the drop; an intro without a low end does not', () => {
  const { play } = film(), silence = { kick: 0, bass: 0 }
  play(6)
  const end = play(12, silence).filter(t => t.setup === 'last')
  expect(end.length).toBeGreaterThan(400)
  expect(Math.max(...dark(end.at(-1)!))).toBeLessThan(.01)
  expect(film().play(15, silence).some(t => t.setup === 'last')).toBe(false)
})

test('a dip of the bass line between two kicks empties nothing', () => {
  const { play } = film()
  expect([...play(14), ...play(.8, { bass: 0 }), ...play(5)].some(t => t.setup === 'last')).toBe(false)
})

test('no shadow blinks: between two cuts it comes and goes slowly', () => {
  const { frame, play } = film(), takes = [...play(6), ...play(8, { build: 1 }), frame({ build: 1 }, 'start'), ...play(12), frame({}, 'release'), ...play(8)]
  takes.slice(1).forEach((t, i) => { if (!t.cut) dark(t).forEach((d, k) => expect(Math.abs(d - dark(takes[i])[k])).toBeLessThan(.07)) })
})

test('30 and 60 frames a second show the same people', () => {
  const [a, b] = [30, 60].map(hz => film(hz).play(4).at(-1)!)
  a.bodies.forEach((p, i) => expect(far(p, b.bodies[i])).toBeLessThan(12))
})

test('no bough that the lens could see is left out', () => {
  const tall = 9 / 16
  for (const setup of ['hero', 'alone', 'bough', 'rise', 'palm'] satisfies Setup[]) {
    const s = shoot(setup), trees = wood(s, new Float32Array(8 * TREES)), all = boughs(0, 12, 6, 3, .2, 1, 1), tan = Math.tan(s.fov * Math.PI / 360), out = new Float32Array(all.length)
    const n = inView(all, trees, s, tan / tall, Math.atan(tan), out), kept = new Set(Array.from({ length: n }, (_, i) => out.slice(4 * i, 4 * i + 4).join()))
    const f = s.at.map((x, i) => x - s.eye[i]), l = Math.hypot(...f), [x, y, z] = f.map(q => q / l), w = Math.hypot(x, z)
    let seen = 0
    for (let i = 0; i < all.length; i += 4) {
      const t = 8 * all[i], d = [trees[t] - s.eye[0], all[i + 1] * trees[t + 3] - s.eye[1], trees[t + 1] - s.eye[2]], ahead = d[0] * x + d[1] * y + d[2] * z
      if (!trees[t + 2] || ahead < 1 || Math.abs((d[0] * -z + d[2] * x) / w) > ahead * tan / tall || Math.abs((d[1] - ahead * y) / w) > ahead * tan) continue
      seen++
      expect(kept.has(all.slice(i, i + 4).join())).toBe(true)
    }
    expect(seen).toBeGreaterThan(5)
  }
})
