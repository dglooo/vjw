// РАЗРЯД · the cutting room: charge, strike, afterglow. The broken clock and the tension of ПОД КОЖЕЙ; what the current does with them. Pure logic, no GL.
import type { FrameInput, ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import type { Setup } from './shots'
import type { Form } from './tree'

const REST: readonly Setup[] = ['gap', 'bristle', 'whole', 'inside', 'limb']
const HOLD: readonly Form[] = ['strike', 'crown', 'lens', 'web', 'channel']
const HOME = 1.72 // the gap of the hold
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** How bright a strike may start. The nearer the channel is to the lens, the less: no strike whitens the frame. */
export const PEAK: Record<Form, number> = { strike: 1, crown: .8, lens: .44, web: .5, channel: .4 }
const GLOW = .34 // the slow plasma after it
/** Light of a strike by its age, s. A strike that the flash budget refused only fades in. */
export const burn = (age: number, paid: boolean, form: Form) => paid ? GLOW + (PEAK[form] - GLOW) * Math.exp(-age / .24) : GLOW * smooth(age / .9)

export function score(tile = false) {
  const broken = clock(tile)
  let used = false, last = NaN, setup: Setup = 'gap', form: Form = 'strike', take = 0, seed = 10, strain = 0, front = 0
  let gap = 1.95, drift = 0, grip = 0, pull = 0, polarity = 1, pole = 1, turn = 0, turned = 0, still = false
  let surge = -1, age = 9, spill = 9, paid = true, gone = 9, on = false, kick = 0, hit = 9, weight = NaN, jolt = 0, tick = 0, hat = 0, roam = 0, spark = 0, load = 0
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop, budget?: FrameInput['flashBudget']) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * (sync.bpm || 174) / 60
    last = time
    age += dt
    spill += t.advance * .8
    strain = t.tense ? strain + step : 0
    if (t.reset) {
      age = spill = gone = 9
      polarity = pole = 1
      grip = pull = jolt = load = 0
    }
    // The thread of the build is the path of the coming bolt: one seed from its first step to the end of the strike.
    if (t.on && t.cut && !t.burst || (t.tense || t.burst) && used) {
      seed++
      used = false
    }
    used ||= t.on
    if (t.cut || t.reset) {
      take++
      if (t.on) form = HOLD[t.phrase % HOLD.length]
      else if (t.tense) form = 'strike'
      setup = t.on ? form : t.tense ? 'thread' : REST[t.phrase % REST.length]
      polarity = 1
      if (t.on) {
        // The drop input has paid for the first strike. Every other one asks the shared budget.
        paid = t.burst || !!budget?.admit()
        age = spill = 0
        drift += 1.9
        jolt = 1
      }
    }
    // The last bolt tears: one more rain of molten metal, then the iron falls and finds its order again.
    if (on && !t.on) gone = spill = 0
    on = t.on

    // Kick: both spheres take charge, the cloud is pulled tight and springs back. Without a drum it still breathes on 1 and 3.
    const struck = v.kick >= .45 && kick < .45, heavy = t.weight !== weight
    kick = v.kick
    weight = t.weight
    hit += step
    if (struck || heavy && hit > 1.7) {
      hit = 0
      pull += (t.on ? 5 : 11) * v.force
      if (t.on) {
        jolt = Math.max(jolt, .6)
        drift -= 1.5 * v.force
        if (age > .3) surge = -.15
      }
    }
    // Snare: the poles are swapped, every grain turns over, then nothing moves but the lens.
    if (t.still && !still && !t.tense) {
      turned++
      if (!t.on) polarity = -polarity
    }
    still = t.still
    if (t.tense) polarity = 1
    const ease = 1 - Math.exp(-dt * 24)
    pole += (polarity - pole) * ease
    turn += (turned - turn) * ease
    if (v.hats >= .5 && hat < .5) tick++
    spark = Math.max(spark * Math.exp(-dt * 16), v.hats >= .5 && hat < .5 ? 1 : 0)
    hat = v.hats

    // A build that is only felt closes the gap and tightens the field already, long before the thread comes.
    load += (t.on ? 0 : smooth(v.build / .4) - load) * (1 - Math.exp(-dt * 1.5))
    const calm = 1.95 - .85 * load
    const want = t.tense ? Math.min(calm, 1.95 - .95 * smooth(strain / 4) - .4 * (1 - Math.exp(-strain / 14))) : t.on ? HOME : calm + .22 * (1 - load) * Math.sin(roam * .8)
    for (let left = t.still && !t.tense ? 0 : dt; left > 0; left -= .01) {
      const d = Math.min(left, .01)
      drift += ((want - gap) * 26 - drift * 7) * d
      gap += drift * d
      pull += (-90 * grip - 9 * pull) * d
      grip += pull * d
    }
    gap = Math.max(.5, gap)
    roam += t.advance * (.35 + .9 * p.uPressure)
    surge = surge < 1.3 ? surge + t.advance * 1.5 : 2
    gone += step
    jolt *= Math.exp(-t.advance * 5)
    // Every two beats the thread feels its way again: in steps, by another path, a little further. It never touches.
    const tries = Math.floor(strain / 2), way = strain - 2 * tries, reach = Math.min(.86, .42 + .12 * tries)
    front = t.on ? Math.min(1.02, .4 + age / .05) : t.tense ? reach * Math.min(1, (1 + Math.floor(way * 5)) / 6) : p.uOpen > 0 ? 1.02 : 0
    const loading = t.on ? smooth((t.u - .84) / .15) : 0, leaving = !t.on && p.uOpen > 0
    const light = t.on ? burn(age, paid, form) * (1 - .72 * loading) + .04 * jolt * (1 - loading) : leaving ? .3 * p.uOpen ** 1.5 : t.tense ? .035 * smooth(strain) : 0
    const rope = t.tense ? smooth(strain / 5) : 0
    return {
      cut: t.cut, burst: t.burst, on: t.on, tense: t.tense, still: t.still, sim: t.sim, advance: t.advance, hush: t.hush, birth: t.birth,
      setup, form, seed, take, side: t.side, orbit: t.orbit, u: t.u, time, gap, home: HOME, roam, pressure: p.uPressure, pole, light, front, age, spill, paid,
      near: form === 'lens' || form === 'channel', // the lens stands in it
      struck: t.on || leaving || gone < 5, boil: t.on ? 1 : 0, jolt,
      thick: t.on ? .62 + .5 * Math.exp(-age / .35) + .14 * jolt : .2, writhe: t.on ? .026 + .05 * smooth(age / 1.2) + .03 * jolt : .012, surge, gone: leaving ? smooth(1.7 * (1 - p.uOpen)) : 0,
      key: t.on ? .32 + .12 * smooth(age) : mix(1, .5, t.hush), corona: t.on ? .3 : .12 + .3 * Math.max(0, grip) + 1.1 * rope, rope, path: t.tense ? 100 + 50 * take + tries : seed, thread: t.tense ? .55 * smooth(strain / 2) * (1 - smooth((way - 1.75) / .25)) : 0,
      grain: {
        uGrip: t.tense ? 1 + .15 * rope : t.on ? mix(.7, 1, loading) + .5 * grip : .45 + 1.1 * grip + .5 * load, uGain: 1.75 - .35 * pole, uTurn: turn, uFlow: t.sim * .035, uTick: tick, uHat: spark, uTremble: t.tense ? .35 + rope : .25 * p.uFlutter + .6 * load,
        uLoose: gone < 1 ? smooth(gone) : 1 - smooth((gone - 1) / 4.5),
      },
      shock: [spill, t.on || leaving ? Math.exp(-.55 * spill) : 0, t.on ? PEAK[form] : 0],
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
