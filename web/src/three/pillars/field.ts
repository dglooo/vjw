// СТОЛБЫ · the field. 128 × 128 steel pillars, a unit apart. Each is a body of its own: it waits, is thrown, flies on, falls and lands. Pure logic, no GL.
import { smooth } from '../../scenes/flight'

export const N = 128
/** The gap in front of this row is the last one to stay lit when the field closes: one line from edge to edge. */
export const LINE = 10
export type Form = 'dome' | 'titan' | 'well' | 'street' | 'relief' | 'wave' | 'skyline' | 'flat'
/** What lies under the field right now. */
export interface Order {
  form: Form
  body: readonly [x: number, z: number] // the middle of the form
  swell: number // how far it has risen, 1 = all the way
  phase: number // the form's own way on: a wave comes nearer, a stair winds
  shut: number // 0: open; 1: flat, closed and black but for one line
  quench: number // everything beyond this z has run down and is dark; −99: nothing
  glow: number // what the gaps let out where no neighbours have parted
  pull: number // how many times faster it is thrown and falls: a shell must be back before the next weight
  loose: number // how far it flies on when it arrives
  eye: readonly [x: number, y: number, z: number] // no pillar hits the lens
  stand: readonly [x: number, y: number, z: number, dx: number, dz: number] // where the lens started and looked: some pillars beside it stand up into the picture
}
/** Units/s of a pressure front. */
export const SPEED = 34
const STEP = 1 / 120, G = 27, FLING = 12 // s of matter, units/s², units/s: nothing is thrown harder
const col = (x: number) => Math.round(x)
const { abs, exp, floor, hypot, max, min, sqrt } = Math
export const at = (x: number, z: number) => (z & N - 1) * N + (x & N - 1)
/** No two rows stand in line: how far a row is moved along x. The same numbers as in steel.glsl. */
export const off = (z: number) => ((z & N - 1) * 37 % 64 / 63 - .5) * .8
let seed = 41 // Numerical Recipes' generator: the same field every time
const lots = Uint8Array.from({ length: 4 * N * N }, () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) >>> 24), lot = (i: number, k: number) => lots[4 * i + k] / 255
const place = (i: number) => (i + 64 & N - 1) - 64

const ROWS = Float32Array.from({ length: N }, (_, z) => off(z)), X = (i: number) => place(i % N) + ROWS[i / N | 0], Z = (i: number) => place(i / N | 0)

/** The height of the thing below at one pillar, with the pillar's own length on top. */
function support(o: Order, x: number, z: number, i: number) {
  const a = lot(i, 0) * 2 - 1, b = lot(i, 1), c = lot(i, 2), dx = x - o.body[0], dz = z - o.body[1], d = hypot(dx, dz)
  switch (o.form) {
    case 'dome': { // a shallow dome: neighbours differ by little. Round it, but not towards the lens, runs a moat full of light
      const foot = 10.5, low = -.6, top = 4.1 * o.swell + low * (1 - o.swell)
      const moat = d > foot - .4 && d < foot + 4.4 ? max(smooth((abs(dx) - 3) / 4), smooth(-dz / 4)) : 0, cap = d < foot ? top - (top - low) * (d / foot) ** 2.7 : .5
      // Before the lens is a shelf just below it, with deep holes; two blocks stand close to the glass.
      const [ex, ey, ez, gx, gz] = o.stand, ahead = (x - ex) * gx + (z - ez) * gz, beside = (z - ez) * gx - (x - ex) * gz, near = ey < 4 ? smooth(1.6 - hypot(.8 * (x - ex), z - ez) / 6) : 0
      if (near && ahead > 1.1 && ahead < 2.1 && beside > -1.45 && beside < -.45) return ey - .62
      if (near && ahead > 0 && ahead < 1 && beside > -.06 && beside < .94) return ey - .6
      if (near && ahead > 0 && ahead < 2 && beside > -1.1 && beside < 1.55) return -3.4 - 2 * c
      const shelf = near * (ey - 1.15), hole = shelf > cap - .2 ? near * (col(x) + z & 1 ? .72 : .1) : d > foot ? .06 : 0
      return max(cap, shelf) + a * (.15 + .13 * near) - (b < hole ? 4 + 4 * c : 0) - moat * (3.6 + 1.6 * c)
    }
    case 'titan': { // all of the half-sphere is out; the ground has fallen away round it
      const R = 10.6
      return d < R ? o.swell * sqrt(R * R - d * d) + a * (.12 + .05 * d) - (b < .06 ? 1.5 * c : 0) : d < R + 4.2 ? -3.4 - 3 * c : .3 * a - (b < .1 ? 1 + 2 * c : 0)
    }
    case 'well': { // the floor is torn open; round the hole everything shoots up, and with every weight other pillars of its wall slide down
      const q = max(abs(dx), abs(dz)), turn = hypot(x - o.stand[0], z - o.stand[2]) < 1.8 ? 0 : floor(o.phase + 1e-6), k = at(col(x) * 5 + turn * 7, z * 3) // what stands beside the lens stays
      if (q < 2.5) return q > 1.2 && lot(k, 0) < .3 ? 8 : -46 + 2.5 * a // some shoot up close to the lens; every weight picks other ones
      if (q < 4.5 && (b < .42 || o.phase >= 1 && lot(k, 0) < .2)) return -3 - 36 * lot(k, 1)
      return o.swell * (4 + 17 * c * smooth((9 - q) / 5)) + .2 * a
    }
    case 'street': { // an open place, then an avenue between towers that step back as they rise
      const bx = floor((abs(x) - 1.7) / 4.4), bz = floor((z - 1) / 5), ax = abs(x) - 1.7 - 4.4 * bx, az = z - 1 - 5 * bz, k = at(bx * 7 + (x < 0 ? 40 : 3), bz * 13 + 5)
      if (z > 9 || abs(x) < 1.7) return -.4 + .1 * a - (b < .16 ? 2.5 * c : 0)
      if (ax > 3.6 || az > 3.5) return -3.2 - 2 * c // the light comes out of the lanes between the blocks
      const edge = min(ax, 3 - ax, az, 3 - az) < .5 ? .62 : 1
      return o.swell * ((4 + 13 * lot(k, 0) ** 1.4 + (bx ? 0 : 2)) * (edge < 1 && lot(k, 1) < .6 ? .5 + .3 * floor(lot(k, 2) * 2) : 1) + .25 * a)
    }
    case 'relief': { // a trench that winds inwards, and the ground climbs towards it
      const s = Math.atan2(dz, dx) / (2 * Math.PI) + d / 9 - o.phase, arm = s - floor(s)
      return d < 1.8 ? 3.2 * o.swell : arm < .34 ? -5 - 3 * b : o.swell * 3.2 * (arm - .34) ** 2 + .05 * a
    }
    case 'wave': { // a wall that comes nearer, seen along its crest; the crest is torn
      const s = dz - 19 * o.phase - 1.2 * Math.sin(dx * .21), crest = o.swell * 13.5 * exp(-(((dx + 9) / 30) ** 2))
      if (s > 2.4 + 1.2 * b && s < 6) return -3 - 3 * c // the ground has torn open at its foot
      return s > 0 ? crest * exp(-((s / (1.2 + 1.3 * b)) ** 2)) * (1 - .45 * c) + .3 * a : crest * exp(-((s / 10) ** 2)) + .5 * a + (s > -2.5 ? 5 * c ** 5 : 0)
    }
    case 'skyline': { // three rows stand up in front of a lit trench; every weight deals new heights
      const n = floor(o.phase + 1e-6), k = at(x * 3 + n * 11, n * 29 + Math.round(dz)), peak = n % 2 ? exp(-(((abs(dx) - 9) / 5) ** 2)) : exp(-((dx / 7) ** 2))
      if (abs(dz) < 1.6) return o.swell * (1 + 7.5 * peak * (.45 + .75 * lot(k, 0)) + 3.4 * lot(k, 1) ** 2 - .6 * (dz + 1))
      return dz < 0 && dz > -13 ? -3.4 - 3 * b : .34 * a - (b < .12 ? 1 + 2 * c : 0)
    }
    default: return .015 * a
  }
}

export function field() {
  const size = N * N, h = new Float32Array(size), v = new Float32Array(size), goal = new Float32Array(size), own = new Float32Array(size), wait = new Float32Array(size)
  const due = [new Float32Array(size), new Float32Array(size)], power = [new Float32Array(size), new Float32Array(size)], light = new Float32Array(2 * size).fill(1), data = new Float32Array(4 * size)
  let slot = 0, owed = 0, thud = 0
  return {
    data, h, v,
    /** A cut: everything is already `share` of the way to the new form, and still moving. `floor_`: only what goes down is; the rest starts from the closed floor. */
    set(o: Order, share: number, floor_ = false) {
      for (let i = 0; i < size; i++) {
        const w = support(o, X(i), Z(i), i)
        own[i] = v[i] = wait[i] = due[0][i] = due[1][i] = 0
        goal[i] = w
        h[i] = floor_ && w > 0 ? 0 : w * (share < 1 ? min(1, share * (.75 + .5 * lot(i, 3))) : 1)
        if (floor_ && w > 0) wait[i] = .03 + .012 * hypot(X(i) - o.body[0], Z(i) - o.body[1]) + .05 * lot(i, 3)
      }
      owed = 0
    },
    /** From now on another form is wanted, but it arrives with a front that starts at a place. */
    turn(x: number, z: number, speed = SPEED) {
      for (let i = 0; i < size; i++) wait[i] = hypot(X(i) - x, Z(i) - z) / speed + .09 * lot(i, 3)
    },
    /** The wave that runs from the horizon to the lens. */
    sweep(z: number, speed: number) {
      for (let i = 0; i < size; i++) wait[i] = max(0, Z(i) - z) / speed + .16 * lot(i, 3)
    },
    /** A blow from below. It runs outwards; heavy pillars hardly leave their place, light ones fly. */
    strike(x: number, z: number, force: number, shell = false) { // a shell is thrown all at once, and only the shell
      slot = 1 - slot
      for (let i = 0; i < size; i++) {
        const d = hypot(X(i) - x, Z(i) - z)
        due[slot][i] = d / (shell ? 4 * SPEED : SPEED) + .035 * lot(i, 3) + 1e-4
        power[slot][i] = shell ? force * (.2 + .8 * lot(i, 2)) / (1 + (d / 10) ** 6) : force * (.18 + 1.35 * lot(i, 2) ** 2.2) / (1 + (d / 17) ** 2)
      }
    },
    /** A hat: some single pillars near a place go up or down by a hand's width. */
    tick(n: number, x: number, z: number) {
      for (let k = 0; k < 26; k++) {
        const j = at(n * 31 + k * 17, n * 7 + k * 5), i = at(Math.round(x + 15 * (lot(j, 0) - .5)), Math.round(z + 15 * (lot(j, 1) - .5)))
        own[i] = own[i] ? 0 : lot(j, 2) < .5 ? .2 : -.24
      }
    },
    /** `dt` seconds of matter time pass, in fixed steps. Returns how hard it lands near the lens. */
    step(dt: number, o: Order) {
      const dim = 1 - exp(-dt * 7), g_ = G * o.pull
      for (let i = 0; i < size; i++) {
        const col = place(i % N), z = Z(i), x = col + ROWS[i / N | 0], a = lot(i, 0), gone = z < o.quench || (o.shut > 0 && o.shut > .06 + .62 * lot(i, 3))
        if (wait[i] > 0) wait[i] -= dt
        else {
          const w = gone ? .015 * a : support(o, x, z, i) + own[i]
          if (abs(w - goal[i]) > (gone ? .001 : .05 + .24 * lot(i, 1))) goal[i] = w // it sticks, then it gives way at once
        }
        for (const k of [0, 1]) { // the gap on the +x side, then the one on the +z side
          // Light comes out where two neighbours part.
          const low = z < o.quench, line = k && z === LINE && (o.shut > .02 || low), next = Math.floor(x - ROWS[z + 1 & N - 1]), part = k ? max(abs(h[i] - h[at(next, z + 1)]), abs(h[i] - h[at(next + 1, z + 1)])) : abs(h[i] - h[at(col + 1, z)])
          const on = line ? low ? 3 : 1 + 2 * o.shut : low ? 0 : +(o.shut < .1 + .74 * lot(i, 2 - k)) * min(1, max(o.glow, .05 + (part - .1) * 1.5))
          light[2 * i + k] += (on - light[2 * i + k]) * dim
        }
      }
      owed += dt
      thud *= exp(-dt * 11)
      while (owed >= STEP - 1e-9) {
        owed -= STEP
        for (let i = 0; i < size; i++) {
          for (let k = 0; k < 2; k++) if (due[k][i] > 0 && (due[k][i] -= STEP) <= 0 && o.shut < .4) v[i] = max(v[i], sqrt(2 * g_ * power[k][i]))
          const g = goal[i]
          if (h[i] === g && v[i] <= 0) { v[i] = 0; continue }
          const over = h[i] >= g
          // Its goal may have dropped below it while it was still being pushed up.
          v[i] = over ? min(v[i], FLING * o.pull) - STEP * g_ : v[i] + STEP * (230 + 60 * lot(i, 2) + 9 * (g - h[i]))
          h[i] += STEP * v[i]
          if (over && h[i] <= g) { // steel on steel: it is there
            thud += min(9, -v[i]) * exp(-hypot(X(i) - o.eye[0], Z(i) - o.eye[2]) / 3) * .02
            h[i] = g
            v[i] = v[i] < -3 ? -.16 * v[i] : 0
          } else if (!over && h[i] >= g) v[i] = min(v[i], sqrt(2 * g_ * o.loose * (.05 + .3 * lot(i, 1)))) // it flies on a little
        }
      }
      for (let i = 0; i < size; i++) {
        data[4 * i] = h[i] + v[i] * owed
        data[4 * i + 1] = light[2 * i]
        data[4 * i + 2] = light[2 * i + 1]
        data[4 * i + 3] = v[i]
      }
      // The lens has its own room: nothing comes up through it, and what is thrown up in front of it does not hide the field.
      const [ex, ey, ez] = o.eye, [, , , gx, gz] = o.stand, cx = Math.round(ex), cz = Math.round(ez)
      for (let z = cz - 6; z <= cz + 6; z++) for (let x = cx - 7; x <= cx + 7; x++) {
        const i = at(x, z), dx = X(i) - ex, dz = z - ez, ahead = dx * gx + dz * gz, beside = abs(dx * gz - dz * gx)
        if (abs(dx) < .62 && abs(dz) < .62) data[4 * i] = min(data[4 * i], ey - .45)
        else if (ahead > 0 && ahead < 6 && beside < .4 + .45 * ahead) data[4 * i] = min(data[4 * i], max(goal[i], ey - .5))
      }
      return thud
    },
  }
}
