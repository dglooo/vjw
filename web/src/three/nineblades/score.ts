// ДЕВЯТЬ ЛЕЗВИЙ · the cutting room: the broken beat of ШОРОХ, and what it does to forty-three blades on nine levels. Pure logic, no GL.
import type { Sync } from '../../audio/sync'
import type { ManualDrop } from '../../frame'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive } from '../rustle/score'
import { shoot, type Form, type Setup } from './shots'
import { BINDU, CELLS, FRAMES, PARTS, STRETCH, TOWER, WALL } from './yantra'

const REST: readonly Setup[] = ['hero', 'bevel', 'hero', 'low']
const HOLD: readonly Setup[] = ['shaft', 'inside', 'wheel', 'maze', 'burst']
const HOME = 7 // beats after the release until everything is back
const HIGH = [1, .66, .5, .4, .3], STEP = [.24, .17, .11, .07, 0] // of the rings at rest, and between neighbours
const FLAT = .5, SUNK = -.17, SPIN = [.45, .63, .63, .785] // where the snare aligns them; how far a ring turns on a beat
const TIPS = [5, 13, 3, 8, 0, 10, 2, 7, 12, 4, 9, 1, 6] // the order in which the outer blades throw filings
export const VEIL = 11 // the left tip never stops
export const HANDS = 6
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number; orbit: number }
export interface Hand { at: [number, number, number]; dir: [number, number]; since: number; force: number; wide: number; count: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** Where a part wants to be: height, turn, slide outwards, lean. */
function goal(form: Form, i: number, spin: number, wave: number): [number, number, number, number] {
  if (i === BINDU) return [form === 'spire' ? 7.4 : form === 'well' ? -9.6 : form === 'sunk' ? .1 : form === 'wheel' ? 2.7 : .62, 0, 0, 0]
  if (i >= WALL) return [form === 'maze' ? 1.75 + 1.35 * Math.sin(wave * 1.5708 + (i - WALL) * 1.9) : .44, 0, 0, 0]
  if (i >= TOWER) {
    const k = i - TOWER, axis = -Math.abs(FRAMES[k].centre[1]) // on the way up every triangle comes onto the axis
    if (form === 'spire') return [.95 + .72 * k, spin, axis, .07 * Math.sin(wave * 1.5708 + k)]
    if (form === 'well') return [.9 - 1.25 * k, spin, axis, 0]
    if (form === 'wheel') return [1.5 + .13 * k, spin + k * .698, axis, 0]
    return [-1.3, 0, 0, 0]
  }
  const { ring, at, group } = CELLS[i], odd = at % 2 - .5
  if (form === 'spire') return [.55 + .12 * ring + .3 * odd, .3 * spin, 1.05 - .28 * ring, ring === 4 ? 0 : .62 + .3 * odd * (wave % 2 < 1 ? 1 : -1)]
  if (form === 'well') return [1.3 - 1.2 * group, spin, .62 - .08 * ring, 0]
  if (form === 'wheel') return [1.1 - .16 * ring + .3 * odd, spin, .95 - .22 * ring, ring === 4 ? 0 : .75 + .5 * odd * (wave % 2 < 1 ? 1 : -1)]
  if (form === 'maze') return [HIGH[ring] + .5 * odd + .25 * Math.sin(wave * 1.5708 + ring), 0, 0, 0]
  return [HIGH[ring] + STEP[ring] * 2 * odd, 0, 0, 0]
}

export function score() {
  const broken = clock(), pose = new Float32Array(4 * PARTS), speed = new Float32Array(4 * PARTS), heat = new Float32Array(PARTS).fill(1), flare = new Float32Array(PARTS), spins = new Float32Array(9), swing = new Float32Array(9)
  const hands: Hand[] = Array.from({ length: HANDS }, () => ({ at: [0, 0, 0], dir: [0, 0], since: 9, force: 0, wide: 0, count: 0 }))
  let last = NaN, setup: Setup = 'hero', shot = 0, orbit = 0, side = 1, cuts = 0, takes = 0, on = false, near = false, gone = 99, weight = NaN, kicked = 9, still = false
  let open = 0, sunk = 0, throws = 0, stamp = 0, wave = 0, glint = 0, jolt = 0, slid = 9
  const tip = (i: number): [number, number, number] => {
    const c = CELLS[i], [x, z] = c.corners.reduce((a, b) => Math.hypot(...b) > Math.hypot(...a) ? b : a), a = pose[4 * i + 1], r = Math.hypot(c.centre[0] * STRETCH, c.centre[1]) || 1
    const px = x * STRETCH + c.centre[0] * STRETCH / r * pose[4 * i + 2], pz = z + c.centre[1] / r * pose[4 * i + 2]
    return [Math.cos(a) * px - Math.sin(a) * pz, pose[4 * i], Math.sin(a) * px + Math.cos(a) * pz]
  }
  const fling = (at: [number, number, number], force: number, wide = 0) => {
    const l = Math.hypot(at[0], at[2]) || 1, h = hands[throws % HANDS]
    Object.assign(h, { at, dir: [1.3 * at[0] / l, 1.3 * at[2] / l], since: 0, force, wide, count: ++throws })
  }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, step = dt * clamp(sync.bpm || 174, 60, 240) / 60
    last = time
    const released = on && !t.on && !t.reset, struck = !t.reset && (t.burst || t.weight !== weight)
    on = t.on
    weight = t.weight
    near = !on && v.build > (near ? .14 : .28)
    gone = released ? 0 : gone + step
    const back = !on && gone < HOME, tense = (t.tense || near) && !on && !back && !t.reset
    const part = t.phrase * (sync.bpm < 120 ? 2 : 1) + +(sync.bpm < 120 && t.u >= .5) // a grid at half time would hold a shot for six seconds
    const next = t.reset ? 'hero' : tense ? 'sink' : on ? part ? HOLD[(part - 1) % HOLD.length] : 'burst' : back ? 'home' : setup === 'home' || setup === 'sink' ? 'hero' : t.cut && shot > 8 ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (cut) {
      setup = next
      shot = orbit = 0
      side = -side
      cuts = t.burst || t.reset ? 0 : cuts + 1
    }
    shot += step
    if (t.reset) {
      gone = 99
      open = sunk = throws = takes = 0
      spins.fill(0)
      swing.fill(0)
      for (const h of hands) h.since = 9
    }
    const { form } = shoot(setup)

    // The build takes the blades one after another; a held breath does it without a build.
    const want = tense ? Math.max(smooth(v.build / .85), .8 * t.hush) : 0
    sunk += (want - sunk) * (1 - Math.exp(-step * (tense ? 3 : 1.4)))
    if (on) sunk = 0
    open = clamp(open + (on ? dt / .22 : -dt / 1.1), 0, 1)

    const kick = Math.min(...t.kicks), hit = !t.reset && kick < kicked && !tense, snare = t.still && !still && !tense
    kicked = kick
    still = t.still
    slid += dt
    // In the hold the levels slide against each other on beats 1 and 3 and on every kick; at rest a kick stamps one group into the ash.
    if (on && (struck || hit) && slid > .2) {
      slid = 0
      wave++
      for (let g = 0; g < 8; g++) spins[g] += (g >> 1) % 2 ? SPIN[g >> 1] : -SPIN[g >> 1]
      for (let k = 0; k < 9; k++) if ((k + wave) % 3) swing[k] += (k % 2 ? 1 : -1) * Math.PI / 3 // a sixth of a turn: tips up become tips down
    }
    // Between the beats they never stand still: the drop leaves them spinning, neighbours against each other.
    if (on) for (let k = 0; k < 9; k++) swing[k] += dt * v.pace * (k % 2 ? 1 : -1) * (.3 + .04 * k + 2.4 * Math.exp(-1.5 * t.birth))
    if (on) for (let g = 0; g < 8; g++) spins[g] += dt * v.pace * ((g >> 1) % 2 ? .16 : -.16)
    if (released) for (let i = 0; i < WALL; i++) pose[4 * i + 1] -= 2 * Math.PI * Math.round(pose[4 * i + 1] / 2 / Math.PI) // the short way home
    if (released) for (let g = 0; g < 9; g++) spins[g] = swing[g] = 0
    jolt = Math.max(jolt * Math.exp(-dt * 9), hit ? v.force : 0)
    for (let i = 0; i < PARTS; i++) flare[i] *= Math.exp(-dt * 4.5)
    if (t.burst) {
      for (let i = 0; i < WALL; i++) speed[4 * i] += i < TOWER ? 9 : 14
      fling([0, .3, 0], 1.9, 3.6)
      fling([0, .5, 0], 2.4, 2.6)
      fling([0, .2, 0], 1.5, 4.2)
    } else if (hit || snare) {
      if (hit) {
        stamp = (stamp + 3) % 8
        CELLS.forEach((c, i) => {
          if (c.group !== stamp) return
          speed[4 * i] -= (on ? 7 : 8.5) * v.force
          flare[i] = 1
        })
        fling([0, .15, 0], .3 * v.force, on ? 4 : 3.4)
      }
      const i = TIPS[throws % TIPS.length]
      flare[i] = 1
      fling(tip(i), (snare ? 1.25 : 1) * (.6 + .4 * v.force))
    }
    for (const h of hands) h.since += dt

    // Bass lifts every other blade, the next beat the others; the snare lays them level for a moment.
    const low = t.pressure * (on ? .5 : .62), pair = Math.abs(t.weight) % 2, slices = Math.max(1, Math.ceil(dt * 240 - 1e-6)), d = dt / slices
    for (let i = 0; i < PARTS; i++) {
      const cell = CELLS[i], to = goal(form, i, cell ? spins[cell.group] : i < WALL ? swing[i - TOWER] : 0, wave)
      if (cell) {
        if (form === 'relief') {
          to[0] = t.still ? FLAT + .05 * (cell.at % 2) : to[0] + low * (cell.at % 2 === pair ? 1 : -.18) * (1 - .12 * cell.ring)
          to[3] = t.still ? 0 : (cell.at % 2 === pair ? .09 : -.03) * low * 2
        } else if (form === 'sunk') {
          const gone = smooth(sunk * 1.12 * CELLS.length / 7 - i / 7)
          to[0] += (SUNK - to[0]) * gone
          heat[i] += (1 - gone - heat[i]) * (1 - Math.exp(-dt * 10))
        } else if (on) to[0] += low * (cell.at % 2 === pair ? .5 : -.1) * (t.still ? 0 : 1)
        if (form !== 'sunk') heat[i] += ((on ? 1.25 : 1) + 1.1 * flare[i] - heat[i]) * (1 - Math.exp(-dt * 14))
      }
      if (!cell && i < WALL && form === 'spire') to[0] *= .94 + .2 * t.pressure // the bass pulls the tower apart
      for (let k = 0; k < 4; k++) {
        const n = 4 * i + k, stiff = k ? 11 : on ? 17 : t.still ? 30 : back ? 8 : 15, damp = k ? .9 : on ? .62 : .55
        if (t.reset || cut && !t.burst && !back && !tense && form !== 'relief') {
          pose[n] = to[k]
          speed[n] = 0
        } else for (let s = 0; s < slices; s++) {
          speed[n] += d * (stiff * stiff * (to[k] - pose[n]) - 2 * damp * stiff * speed[n])
          pose[n] += d * speed[n]
          if (!k && cell && !on && form === 'relief' && pose[n] < .1) { // the ground stops it
            pose[n] = .1
            speed[n] = Math.abs(speed[n]) * .25
          }
        }
      }
    }
    for (let i = TOWER; i < BINDU; i++) heat[i] = i < WALL ? 1.15 + .5 * t.pressure * ((i + t.weight) % 2) : form === 'maze' ? .7 : .12
    heat[BINDU] = .3 + .5 * t.pressure + .8 * sunk
    glint += (t.tick * .31 - glint) * (1 - Math.exp(-dt * 16))
    orbit += side * v.orbit * (dt * (tense ? .03 : on ? .2 : .07) + (t.still ? dt * .22 : 0))
    const u = clamp(shot / (on ? 8 : tense ? 14 : 16), 0, 1)
    return { ...t, tense, cut, setup, view: shoot(setup, u * v.orbit, orbit, setup === 'burst' && t.phrase === 0 ? Math.exp(-7 * t.birth) : 0), orbit, flip: cuts % 2 > 0 && setup !== 'hero' && setup !== 'sink', back, open, sunk, pose, heat, hands, veil: tip(VEIL), glint, jolt }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
