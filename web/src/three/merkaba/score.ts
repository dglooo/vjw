// МЕРКАБА · the cutting room. The broken beat of ШОРОХ, and what it does to two bodies held together by one open seam. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import { shoot, type Setup } from './shots'

const REST: readonly Setup[] = ['hero', 'side', 'hero', 'tip']
const HOLD: readonly Setup[] = ['surface', 'crown', 'rift', 'side', 'inside']
const THIRD = 2 * Math.PI / 3 // the star is itself again after every third of a turn
/** Where each piece goes when the star is torn: along the seam, away from it, towards the lens; and how it tips. */
const FLY = [
  { shift: [-.5, 1.15, .1], tip: [.1, .45, .5] }, { shift: [1.15, -.42, .75], tip: [.35, -.5, -.55] },
  { shift: [1.2, .75, -.5], tip: [-.3, .6, -.5] }, { shift: [-1.1, -.12, .3], tip: [.25, -.55, .5] },
] as const
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number; orbit: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export function score() {
  const broken = clock(), rings = [0, 1, 2].map(() => ({ at: [0, 0] as [number, number], age: 9, force: 0 }))
  let last = NaN, weight = NaN, setup: Setup = REST[0], shot = 0, orbit = 0, side = 1, flip = false, takes = 0
  let on = false, near = false, wait = 0, lull = 0, gone = 99, kicked = 9, still = false, tick = 0, heard = 9, air = 0
  let yaw = 0, rel = 0, aim = 0, gap = .06, tear = 0, thin = 0, flow = 0, suck = 0, blast = 0, storm = 9, gale = 0, jolt = 9, jolts = 0, heardHat = 9, hot = 1, ring = 0, low = 0
  const splash = (x: number, z: number, force: number) => Object.assign(rings[ring = (ring + 1) % 3], { at: [x, z], age: 0, force })
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * clamp(sync.bpm || 174, 60, 240) / 60
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    on = t.on
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || on) near = !on && v.build > (near ? .14 : .28)
    const sign = t.tense || near
    lull = sign ? 0 : lull + step
    gone = released ? 0 : gone + step
    const back = !on && gone < 8, tense = (sign || wait > 0 && lull < 8) && !on && !t.reset && !back, waited = wait > 0 && !tense
    wait = tense ? wait + step : 0
    const next: Setup = tense ? 'press' : on ? t.phrase ? HOLD[(t.phrase - 1) % HOLD.length] : 'wide' : released ? 'hero' : t.cut && shot > 3 && !back || waited ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || released || next !== setup
    if (t.reset) {
      takes = yaw = rel = aim = flow = suck = tear = thin = blast = low = 0
      gone = storm = jolt = 9
      gap = .06
    }
    if (cut) {
      setup = t.reset ? REST[0] : next
      shot = orbit = 0
      side = -side
      flip = on && !t.burst && !flip
      if (on) {
        storm = 0
        gale = t.burst ? 1.5 : .7
      }
    }
    shot += step
    if (t.burst) {
      rel = aim = 0
      thin = suck = 0
    }

    // Bass opens the seam. A kick lines the two bodies up and peels a fan of splinters off; in the hold it turns the star by a third as well.
    low += (v.bass - low) * (1 - Math.exp(-dt * 7))
    const kick = Math.min(...t.kicks), hit = kick < kicked || struck && !t.reset && v.bass > .12
    kicked = kick
    const press = tense ? smooth(wait / 5) : 0, force = v.force
    if (hit && !tense) {
      aim = on ? aim + (struck ? THIRD : 0) : Math.round(aim / THIRD) * THIRD
      blast = Math.max(blast, on ? 1 : .8)
      heard = 0
      splash(on ? .6 * side : 0, 0, force * (t.burst ? 3 : on ? 1.3 : .75))
    }
    heard += step
    // Pressed together they counter-rotate faster and faster; at rest they drift apart until the next kick.
    if (tense) aim += dt * v.pace * (.8 + 5.5 * press)
    else if (!on && heard > .7) aim += dt * v.pace * .6 * Math.max(0, 1 - Math.abs(aim - Math.round(aim / THIRD) * THIRD) / .6) // never as far as the next face
    rel += (aim - rel) * (1 - Math.exp(-dt * (on ? 8 : tense ? 12 : 10)))
    yaw += dt * v.pace * (on ? .3 : tense ? .1 : .09 * Math.cos(time * .21))
    const ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-dt * rate))
    gap = ease(gap, tense ? .012 : .03 + .1 * low * force + .08 * blast * force, tense ? 5 : 18)
    thin = ease(thin, press, 5)
    suck = ease(suck, tense ? smooth(wait / 3) : 0, tense ? 3 : 9)
    blast *= Math.exp(-dt * (on ? 3.2 : 4.4))
    hot = 1 + .4 * thin + .22 * blast + .15 * low

    // On every weight of the hold it is torn along the seam, hangs, and locks again just before the next one. The first tear goes furthest.
    const w = clamp(t.beat / 2 - t.weight, 0, 1), first = on && !t.phrase, wide = !on ? 0 : force * (t.birth < 1 ? 1.35 : first ? 1 : setup === 'inside' ? .3 : setup === 'crown' ? .75 : .85)
    const want = on ? wide * smooth(w / .1) * (1 - .97 * smooth((w - .56) / .34)) : .09 * blast * force * (tense ? 0 : 1)
    tear = t.burst || on && cut ? want : ease(tear, want, on ? 30 : 9)
    flow += dt * v.pace * (tense ? -.32 * smooth(wait / 2) : .016 + .05 * low + .34 * blast ** 2 + (on ? .15 : 0))
    storm += dt
    air = struck || !on ? 0 : air + dt * v.pace

    // A snare jolts the rock. The glass does not feel it.
    if (t.still && !still) {
      jolt = 0
      jolts++
    }
    still = t.still
    jolt += dt
    if (t.tick !== tick) heardHat = 0
    tick = t.tick
    heardHat += dt
    for (const r of rings) r.age += dt
    const knock = tense ? 0 : force * Math.exp(-jolt * 6.5), sway = Math.sin(jolt * 34) * knock * (jolts % 2 ? 1 : -1), shiver = press * .006
    orbit += side * v.orbit * dt * (tense ? .03 : on ? .2 : .04)
    const birth = setup === 'wide' ? Math.exp(-t.birth * 3.4) : 0, view = shoot(setup, birth ? (1 - birth) * v.orbit : Math.min(1, shot / 12) * v.orbit, orbit)
    view.fov += 16 * birth ** 2 * v.orbit // thrown back by the blow
    const turned = on && t.weight % 2 ? -1 : 1 // every other tear goes the other way
    const out = tear * (1 + .34 * air), roll = tear * (1 + 1.25 * air) // torn apart they never stand still: they drift on and tumble
    const pieces = FLY.map((f, i) => {
      const open = (i % 2 ? -.5 : .5) * gap, rock = i < 2 ? 1 : 0
      return {
        shift: [turned * f.shift[0] * out + rock * sway * .07, f.shift[1] * out + open + .28 * tear + (i > 1 ? 0 : .3 * gap) + rock * knock * .05, f.shift[2] * out + rock * knock * .1 + (view.star ? 0 : rock ? .34 : -.3)] as const,
        tip: [f.tip[0] * roll + shiver * Math.sin(time * 61 + i), turned * f.tip[1] * roll, turned * f.tip[2] * roll + rock * sway * .07 + shiver * Math.sin(time * 73 + 2 * i)] as const,
      }
    })
    const blow = Math.min(1, storm / .06) * gale * force * (1 - Math.exp(-storm * 2.1)) * (1 - smooth((storm - 1.6) / 2.4))
    const rush = on ? gale * Math.exp(-storm * 4.2) : 0
    return {
      ...t, rush, tense, cut, setup, view, flip, back, press,
      turn: [.06 + yaw + rel / 2, .02 + yaw - rel / 2 + (view.star ? .2 : Math.PI / 3)] as const, pieces, tear, gap, thin, hot, flow, suck, blast, storm: blow, rings, hat: tick % 512 + Math.min(.99, heardHat),
      shake: on ? .035 * force * Math.exp(-t.birth * 3.2) * Math.sin(t.birth * 47) : 0,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
