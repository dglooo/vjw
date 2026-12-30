// ТЕНИ · who stands where at this moment, and how black each shadow is. Pure logic, no GL.
import { smooth } from '../../scenes/flight'
import { along, BONES, HEAD, place, pose as bend, type Pose } from '../twice/skeleton'
import { POSES } from './poses'
import { ROBE } from './people'
import type { P3, Setup, Shot } from './shots'

export const LOCK = 1.1 // beats that a snare holds one of them
const STEP = .325 // how far one key of a walk goes, for a body of size 1
/** How far a held shadow is pulled aside, in metres for every metre behind its body: out at once, back in a long glide. */
export const pulled = (beats: number) => .46 * smooth(beats / .6) * (1 - smooth((beats - LOCK) / 1.1))

export interface Body { at: P3; size: number; yaw: number; group: number; wear: number; open: number; pose: Pose; blow: number; force: number }
export interface Light { at: readonly [x: number, z: number]; lamp: P3; pane: readonly [x: number, y: number, wide: number, high: number]; dark: number; reach: number; soft: number; pull: number }
interface Moment {
  setup: Setup; base: Shot; tense: boolean
  own: readonly { s: number; held: number; way: number }[] // the time of each group
  steps: number; shot: number; wait: number; gone: number // keys of a walk; beats of the shot, of the tension, since the release
  time: number; blow: number; power: number // s; s since the last blow, how hard it was
}
export const BROW: P3 = [0, 1.745, .036]
const bones = new Float32Array(12 * BONES)
/** How far the forehead is before the feet. */
const brow = (p: Pose, size: number) => { bend(p, bones); return place(bones, 12 * HEAD, BROW)[2] * size }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** All at once, and then slower and slower: 0…1. */
const rush = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3
// They breathe, and nobody ever stands quite still: which number of a pose, how much, how fast.
const BREATH = [[4, 1.1, 1.1], [6, 2.2, .93], [8, 1.6, .51], [5, .7, .37], [9, 2, .43], [11, 2.4, .71], [20, 2.6, .63], [14, 3, .57], [23, 3, .77]]
const DIP = [[29, 11], [31, 25], [33, 11], [35, 25], [6, -9], [9, -7]] // a blow goes into the knees

export function play(q: Moment): { bodies: Body[]; lights: Light[] } {
  const bodies: Body[] = [], lights: Light[] = [], lead = q.base.groups.findIndex(g => g.pair), dip = q.power * (Math.exp(-7 * q.blow) - Math.exp(-28 * q.blow))
  q.base.groups.forEach((g, i) => {
    const o = q.own[i], sway = (s: number) => Math.cos(Math.PI * s), rock = g.pair ? sway(q.own[lead].s) : 0 // from one weight to the next
    let dark = g.dark, wide = 0, high = 0
    if (q.tense) dark *= 1 - smooth((q.wait - 1.5 - 3 * i) / 4) // one after another
    if (q.setup === 'home') dark *= i ? smooth(q.gone / 1.4) : 1 - smooth((q.gone - .4) / 3)
    if (q.setup === 'rise' && i) dark *= 1 - smooth((q.shot - .8) / .7)
    g.who.forEach((who, k) => {
      const walks = who.keys[0] === 'step' || who.keys[0] === 'pace', a = who.yaw * Math.PI / 180, b = q.time + 1.7 * i + 2.9 * k, { yaw } = who
      let s = o.s + .12 * k, { size } = who, [x, , z] = who.at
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
      if (q.tense) x += Math.sign(g.at[0] || 1) * 1.5 * smooth((q.wait - 1 - 3 * i) / 4.4) // behind the trunk beside it
      let up = who.at[1], open = who.open ?? 0
      if (q.setup === 'rise') {
        if (i) x = lerp(who.at[0], 0, smooth(q.shot / 1.4 + .1))
        else { // up out of the water, further than he is high, and slowly over the wood
          s = .75 * o.s
          x += .06 * size * o.s // he wades towards the light, and every step lets him down
          up = size * (rush(q.shot / 2.6) - 1 + .1 * Math.sin(Math.PI * smooth(q.shot / 4)) - .03 * Math.sin(Math.PI * o.s) ** 2)
          size *= .86 + .14 * rush(q.shot / 2.2)
        }
      }
      if (open) { // each step lifts the hem
        x += .07 * size * sway(o.s)
        open *= 1 + .16 * Math.sin(Math.PI * o.s) ** 2
      }
      const pose = along(who.keys.map(key => POSES[key]), s)
      for (const [j, d, f] of BREATH) pose[j] += d * Math.sin(f * b + j)
      for (const [j, d] of DIP) pose[j] += d * dip
      pose[4] -= 3 * rock * Math.sin(a)
      wide = Math.max(wide, Math.abs(x) + (who.wear & ROBE ? 1.8 : 1.05) * size)
      high = Math.max(high, 2.3 * size)
      bodies.push({ at: [g.at[0] + x, up, g.at[1] + z], size, yaw, group: i, wear: who.wear, open, pose, blow: 1.95 - 4.4 * q.blow, force: .17 * q.power * Math.exp(-1.6 * q.blow) })
    })
    if (g.pair) { // two who sway; whatever they do, their foreheads touch
      const b = bodies[bodies.length - 1], a = b.yaw * Math.PI / 180, far = brow(b.pose, b.size)
      b.at = [g.at[0] + .09 * g.who[0].size * rock - far * Math.sin(a), b.at[1], g.at[1] - far * Math.cos(a)]
    }
    // At first his lamp stands low and far to one side: his shadow sweeps over the trees and the water while it comes round.
    const swing = q.setup === 'rise' && !i ? 1 - rush(q.shot / 2.4) : 0
    const aside = g.lamp[0] - 30 * swing, up = g.lamp[1] - 13 * swing, far = g.lamp[2], line = Math.max(0, far) * (g.at[0] - q.base.eye[0]) / Math.abs(g.at[1] - q.base.eye[2])
    lights.push({ at: g.at, lamp: [aside + line, up, -far], pane: g.pane ?? [0, high / 2, wide, high / 2 + .2], dark, reach: g.reach, soft: g.soft, pull: o.way * pulled(o.held) * (far < 0 ? .35 : 1) }) // flat on the water it is long as it is
  })
  return { bodies, lights }
}
