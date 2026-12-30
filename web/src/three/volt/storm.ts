// АТЛЕТИКА ЗВУКА · the storm: when the current strikes, how hard, and what kind of way it takes. Both looks ask here, and each finds its own
// places. Many strikes, every one of them short, and the next one somewhere else. Pure logic.
import { smooth } from '../../scenes/flight'

/** Into the person · into a letter · right across the picture · up from below · from letter to letter · far behind him · past the lens. */
export type Kind = 'man' | 'letter' | 'across' | 'rise' | 'chain' | 'far' | 'lens'
/** `side`: where it comes from. `late`: s until its leader starts. */
export interface Shot { kind: Kind; side: 1 | -1; force: number; late: number }
/** `beats`: how many have gone by since the last frame. */
export interface Drums { dt: number; beats: number; on: boolean; drop: boolean; tense: boolean; kick: boolean; snare: boolean; hat: boolean }

// The drop: twelve in half a second, from all sides. Two or three lead, the others are thinner.
const DROP: readonly (readonly [Kind, 1 | -1, number, number])[] = [
  ['man', -1, 1, 0], ['letter', 1, 1, .04], ['far', -1, .5, .02], ['far', 1, .45, .08], ['rise', 1, .6, .12], ['chain', -1, .55, .16],
  ['man', 1, 1, .21], ['lens', -1, .8, .26], ['letter', -1, .6, .3], ['far', 1, .5, .33], ['chain', 1, .55, .38], ['across', -1, .95, .44],
]
const MAIN: readonly Kind[] = ['man', 'across', 'man', 'letter', 'man', 'lens'], THIN: readonly Kind[] = ['letter', 'far', 'chain', 'letter', 'rise', 'far', 'letter', 'chain'], BUILD: readonly Kind[] = ['letter', 'chain', 'letter', 'far']

/** `rich`: how many more thin ones come with every drum. The flat poster throws no light on a room, so it can take more of them. */
export function storm(rich = 0) {
  let dice = 5, side: 1 | -1 = 1, idle = 9, strain = 0, next = 0, wave = 9
  const rand = () => (dice = dice * 16807 % 2147483647) / 2147483647
  // The kinds come in changing order, the sides take turns.
  const kinds = (list: readonly Kind[]) => { const next = deck(rand), all = list.map((_, i) => i); return () => list[next(all)] }, mains = kinds(MAIN), thins = kinds(THIN), builds = kinds(BUILD)
  const shot = (kind: Kind, force: number, late: number): Shot => ({ kind, side: side = side < 0 ? 1 : -1, force, late })
  const main = (force: number, late: number) => shot(mains(), force, late)
  const thin = (n: number, force: number, spread: number) => Array.from({ length: n }, () => shot(thins(), force * (.8 + .4 * rand()), spread * rand()))
  return (d: Drums): Shot[] => {
    let out: Shot[] = []
    idle += d.dt
    if (d.drop) {
      out = DROP.map(([kind, s, force, late]) => ({ kind, side: s * side as 1 | -1, force, late }))
      side = side < 0 ? 1 : -1
      wave = 0
    } else if (d.on) {
      const was = wave
      wave += d.beats
      // After the drop it comes in waves, every half beat for a bar; then every kick is a volley, a snare a small one, and it is never quiet for long.
      if (d.kick || was < 4 && Math.floor(2 * wave) !== Math.floor(2 * was) && was >= .9) out = [main(.9 + .1 * rand(), 0), ...(rand() < .65 ? [main(.76 + .1 * rand(), .14 + .08 * rand())] : []), ...thin(3 + rich + Math.floor(3 * rand()), .5, .22)]
      else if (d.snare) out = thin(2 + rich + Math.floor(2 * rand()), .5, .12)
      else if (idle > (d.hat ? .06 : .12) / (1 + .5 * rich)) out = thin(1, .42, 0)
    } else if (d.tense) {
      // The build: thin ones into the letters on both sides of him, sooner and harder every time. He is spared until the drop.
      const load = smooth((strain += d.beats) / 9)
      next -= d.dt
      if (next <= 0) {
        next += (.5 + rand()) / (6.5 + 11 * load)
        out = [shot(builds(), .32 + .24 * load, 0)]
      }
    }
    if (!d.tense) strain = next = 0
    if (out.length) idle = -Math.max(...out.map(s => s.late))
    return out
  }
}
/** Gives the letters of `from` in changing order: every one of them comes, and never the same twice in a row. */
export function deck(rand: () => number) {
  let left: number[] = [], last = -1
  return (from: readonly number[]) => {
    let fit = left.filter(i => from.includes(i) && i !== last)
    if (!fit.length) fit = (left = [...from]).filter(i => i !== last)
    last = fit[Math.floor(rand() * fit.length)] ?? from[0]
    left = left.filter(i => i !== last)
    return last
  }
}
