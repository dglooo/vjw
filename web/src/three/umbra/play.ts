// ТЕНИ · who stands where at this moment, and how black each shadow is. Pure logic, no GL.
import { smooth } from '../../scenes/flight'
import { along, BONES, HEAD, place, pose as bend, type Pose } from '../twice/skeleton'
import { POSES } from './poses'
import type { P3, Setup, Shot } from './shots'

export const LOCK = 1.1 // beats that a snare holds one of them
const STEP = .325 // how far one key of a walk goes, for a body of size 1
/** How far a held shadow is pulled aside, in metres for every metre behind its body: out at once, back in a long glide. */
export const pulled = (beats: number) => .62 * smooth(beats / .45) * (1 - smooth((beats - LOCK) / 1.1))

export interface Body { at: P3; size: number; yaw: number; group: number; wear: number; pose: Pose; blow: number; force: number }
export interface Light { at: readonly [x: number, z: number]; lamp: P3; pane: readonly [x: number, y: number, wide: number, high: number]; dark: number; reach: number; soft: number; pull: number }
interface Moment {
  setup: Setup; base: Shot; tense: boolean
  own: readonly { s: number; held: number; way: number }[] // the time of each group
  steps: number; shot: number; wait: number; gone: number // keys of a walk; beats of the shot, of the tension, since the release
  time: number; blow: number; power: number // s; s since the last blow, how hard it was
}
const BROW: P3 = [0, 1.75, .055], bones = new Float32Array(12 * BONES)
/** How far the forehead is before the feet. */
const brow = (p: Pose, size: number) => { bend(p, bones); return place(bones, 12 * HEAD, BROW)[2] * size }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
// They breathe, and nobody ever stands quite still: which number of a pose, how much, how fast.
const BREATH = [[4, 1.1, 1.1], [6, 2.2, .93], [8, 1.6, .51], [5, .7, .37], [9, 2, .43], [11, 2.4, .71], [20, 2.6, .63], [14, 3, .57], [23, 3, .77]]
const DIP = [[29, 11], [31, 25], [33, 11], [35, 25], [6, -9], [9, -7]] // a blow goes into the knees

export function play(q: Moment): { bodies: Body[]; lights: Light[] } {
  const bodies: Body[] = [], lights: Light[] = [], lead = q.base.groups.findIndex(g => g.pair), dip = q.power * (Math.exp(-7 * q.blow) - Math.exp(-28 * q.blow))
  q.base.groups.forEach((g, i) => {
    const o = q.own[i], sway = g.pair ? Math.cos(Math.PI * q.own[lead].s) : 0 // from one weight to the next
    let dark = g.dark, wide = 0, high = 0
    if (q.tense) dark *= 1 - smooth((q.wait - 1.5 - 2.2 * i) / 2.6) // one after another
    if (q.setup === 'home') dark *= i ? smooth(q.gone / 1.4) : 1 - smooth((q.gone - .4) / 3)
    if (q.setup === 'rise' && i) dark *= 1 - smooth((q.shot - .8) / .7)
    g.who.forEach((who, k) => {
      const walks = who.keys[0] === 'step' || who.keys[0] === 'pace', a = who.yaw * Math.PI / 180, b = q.time + 1.7 * i + 2.9 * k
      let s = o.s + .12 * k, { size, yaw } = who, [x, , z] = who.at
      if (walks) {
        s = q.steps
        const far = STEP * size * (s - 3)
        x += far * Math.sin(a)
        z += far * Math.cos(a)
      }
      if (q.setup === 'home') {
        if (i) x = lerp(.25 * x, x, smooth(q.gone / 5))
        else s = 2 * smooth(q.gone / 4.4)
      }
      if (q.tense) x += Math.sign(g.at[0] || 1) * 1.5 * smooth((q.wait - 1 - 2.2 * i) / 3) // behind the trunk beside it
      if (q.setup === 'rise') {
        if (i) x = lerp(who.at[0], 0, smooth(q.shot / 1.25 + .12))
        else { // from his knees to his full height, and round to the hall
          s = smooth(.3 + q.shot / 1.6) + o.s
          yaw = 44 * (1 - smooth(q.shot / 1.8))
          size *= .9 + .1 * smooth(q.shot / 1.2)
        }
      }
      const pose = along(who.keys.map(key => POSES[key]), s)
      for (const [j, d, f] of BREATH) pose[j] += d * Math.sin(f * b + j)
      for (const [j, d] of DIP) pose[j] += d * dip
      pose[4] -= 3 * sway * Math.sin(a)
      wide = Math.max(wide, Math.abs(x) + 1.05 * size)
      high = Math.max(high, 2.3 * size)
      bodies.push({ at: [g.at[0] + x, who.at[1], g.at[1] + z], size, yaw, group: i, wear: who.wear, pose, blow: 1.95 - 4.4 * q.blow, force: .17 * q.power * Math.exp(-1.6 * q.blow) })
    })
    if (g.pair) { // two who sway; whatever they do, their foreheads touch
      const b = bodies[bodies.length - 1], a = b.yaw * Math.PI / 180, far = brow(b.pose, b.size)
      b.at = [g.at[0] + .09 * g.who[0].size * sway - far * Math.sin(a), b.at[1], g.at[1] - far * Math.cos(a)]
    }
    const [aside, up, far] = g.lamp, line = Math.max(0, far) * (g.at[0] - q.base.eye[0]) / Math.abs(g.at[1] - q.base.eye[2])
    lights.push({ at: g.at, lamp: [aside + line, up, -far], pane: g.pane ?? [0, high / 2, wide, high / 2 + .2], dark, reach: g.reach, soft: g.soft, pull: o.way * pulled(o.held) * (far < 0 ? .35 : 1) }) // flat on the water it is long as it is
  })
  return { bodies, lights }
}
