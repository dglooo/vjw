// АТЛЕТИКА ЗВУКА · how one strike burns: a dim leader that feels its way in steps, the return stroke, some more strokes through the
// same channel at uneven times, and out. The channel flickers; the light it throws into the room rises once and only falls. Pure logic.
import type { FrameInput } from '../../frame'

const { exp, floor, max, min } = Math
export const LEADER = .035 // s until the return stroke
export const REFUSED = .15 // light of a strike that the flash budget refused: the channel burns, the room stays dark
/** `strokes`: when they come, s. `lit`: how much light it throws. */
export interface Strike { age: number; seed: number; force: number; strokes: readonly number[]; lit: number }
export const OUT: Strike = { age: 9, seed: 1, force: 0, strokes: [LEADER], lit: 0 }

/** `lit`: how much of its light may fall on the picture; the flash budget decides. `lead`: how long its leader is on the way. All of it takes a fifth of a second. */
export function strike(seed: number, force: number, lit: number, lead = LEADER): Strike {
  let dice = 1 + seed * 7919 % 2147483646, t = lead
  const rand = () => (dice = dice * 16807 % 2147483647) / 2147483647, strokes = [t]
  for (let n = rand() < .3 ? 1 : 2; n > 0; n--) strokes.push(t += .034 + .032 * rand())
  return { age: 0, seed, force, strokes, lit }
}
/** Whether a strike may light the picture. `paid`: the drop input has paid for it. All others ask the shared flash budget, never more than three times
 *  in two seconds, and by its clock: the layer's own may run faster. */
export function purse() {
  let last = -9
  return (budget: FrameInput['flashBudget'], paid = false) => {
    const now = budget?.time ?? 0, yes = paid || now - last > .66 && !!budget?.admit()
    if (yes) last = now
    return yes
  }
}
/** What burns now. `stroke`: -1 the leader, 0 the return stroke, 1… the others. */
export function burning({ age, force, strokes, lit }: Strike) {
  let stroke = -1
  while (stroke + 1 < strokes.length && age >= strokes[stroke + 1] - 1e-6) stroke++
  if (age < 0) return { stroke, front: 0, channel: 0, branches: 0, older: 0, torn: 0, lamp: 0 }
  const since = age - (stroke < 0 ? 0 : strokes[stroke]), last = stroke === strokes.length - 1
  const lead = strokes[0], lamp = age < lead - 1e-6 ? 0 : lit * exp(-(age - lead) / .2)
  if (stroke < 0) return { stroke, front: (1 + floor(age / lead * 8)) / 8.5, channel: .2, branches: .5, older: 0, torn: 0, lamp }
  const first = !stroke, peak = first ? 1 + .8 * exp(-since / .02) : .55 + .3 * ((strokes[stroke] * 977) % 1), fade = exp(-since / .026)
  return {
    stroke, front: 1.1, lamp,
    channel: force ** .3 * peak * (last ? exp(-since / .032) : .3 + .7 * fade), // the current holds on between two strokes, and tears at the end
    branches: (first ? 1.3 : .6) * exp(-since / (first ? .045 : .022)),
    older: .8 * peak * exp(-since / .06), torn: last ? min(1, max(0, since - .02) / .06) : .22 * (1 - fade),
  }
}
