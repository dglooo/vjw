// ВОЛОСЫ · the comb. Every lock hangs on a string of its own: no stretch, real inertia, out of the water, outside the head.
// Dynamic follow-the-leader (Müller, Kim, Chentanez 2012): one pass from the root to the tip, no iterations.
export const LOCKS = 400, NODES = 24
export const SKULL = [0, 19, 0, 12.4, 15, 14] as const // middle, half sizes. Metres: the head is a hill
const H = 1 / 60, MOST = 18 // s of the matter per step, steps in one frame

export interface Seat { x: number; y: number; z: number; out: readonly [number, number, number]; long: number; r: number; seed: number; layer: number }
/** What pulls at the hair. `lift` blows it off the head, `whip` sweeps, `swirl` turns it round the head. `stiff`: 0 hangs like a chain, .5 stands like a brush. */
export interface Pull { gravity: number; drag: number; lift: number; whip: readonly [number, number, number]; swirl: number; roam: number; stiff: number; jerk: readonly [number, number, number] }

export function comb() {
  const size = 3 * LOCKS * NODES, now = new Float32Array(size), was = new Float32Array(size), speed = new Float32Array(size), air = new Float32Array(size)
  let seats: readonly Seat[] = [], head = false, left = 0, time = 0
  /** One slice of `h` seconds. */
  function step(p: Pull, h: number, damp: number) {
    const [cx, cy, cz, ax, ay, az] = SKULL, soft = 1 / (1 + h * p.drag), [jx, jy, jz] = p.jerk
    for (let l = 0; l < seats.length; l++) {
      const s = seats[l], link = s.long / (NODES - 1), bend = p.stiff * link, k = 3 * NODES * l, skin = 1.01 + .05 * s.layer
      let px = now[k] = s.x + jx, py = now[k + 1] = s.y + jy, pz = now[k + 2] = s.z + jz
      // Without weight a lock rises along the scalp, and opens above it like a fan. Its end is blown harder than its root, so nothing folds.
      const nx = (s.x - cx) / ax, fan = 1.5 * Math.max(-1, Math.min(1, 1.1 * nx + .5 * (s.seed - .5))), fx = Math.sin(fan), fy = Math.cos(fan), fz = .7 * (s.seed * 17 % 1 - .75)
      const up = Math.min(1, p.lift / 6)
      let dx = s.out[0] + up * (.25 * nx - s.out[0]), dy = s.out[1] + up * (1 - s.out[1]), dz = s.out[2] * (1 - up)
      for (let n = 1; n < NODES; n++) {
        const i = k + 3 * n, x = now[i], y = now[i + 1], z = now[i + 2]
        let ux = air[i] + p.whip[0], uy = air[i + 1] + p.whip[1], uz = air[i + 2] + p.whip[2]
        if (head) {
          const a = p.lift * (.35 + 1.3 * n / NODES), q = Math.max(0, Math.min(1, (y - cy + 5) / 11)), open = q * q * (3 - 2 * q)
          ux += a * (.25 * nx + open * (fx - .25 * nx)) - p.swirl * (y - cy) / 25
          uy += a * (1 + open * (fy - 1)) + p.swirl * (x - cx) / 25
          uz += a * open * fz
        }
        const vx = (speed[i] + h * p.drag * ux) * soft, vy = (speed[i + 1] + h * (p.drag * uy - p.gravity)) * soft, vz = (speed[i + 2] + h * p.drag * uz) * soft
        let qx = x + h * vx, qy = y + h * vy, qz = z + h * vz
        const wx = qx, wy = qy, wz = qz
        if (head) { // the scalp, one layer of hair above the other
          const ex = (qx - cx) / ax, ey = (qy - cy) / ay, ez = (qz - cz) / az, e = Math.sqrt(ex * ex + ey * ey + ez * ez)
          if (e < skin && e > 1e-3) {
            const m = skin / e
            qx = cx + (qx - cx) * m
            qy = cy + (qy - cy) * m
            qz = cz + (qz - cz) * m
          }
        }
        if (head && qy < .03) qy = .03 // it floats
        // Hair bends, it does not fold.
        let ox = qx - px + bend * dx, oy = qy - py + bend * dy, oz = qz - pz + bend * dz
        const o = 1 / Math.sqrt(ox * ox + oy * oy + oz * oz + 1e-9)
        dx = ox *= o
        dy = oy *= o
        dz = oz *= o
        px += link * ox
        py += link * oy
        pz += link * oz
        now[i] = px
        now[i + 1] = py
        now[i + 2] = pz
        speed[i] = (px - x) / h
        speed[i + 1] = (py - y) / h
        speed[i + 2] = (pz - z) / h
        if (n > 1) { // what this node was pulled back by, the one before it feels
          speed[i - 3] -= damp * (px - wx) / h
          speed[i - 2] -= damp * (py - wy) / h
          speed[i - 1] -= damp * (pz - wz) / h
        }
      }
    }
  }
  return {
    now,
    seats: () => seats,
    /** New places. `pose`: where every node is, or straight along `out`. */
    seat(next: readonly Seat[], onHead: boolean, pose?: Float32Array) {
      seats = next
      head = onHead
      left = 0
      speed.fill(0)
      if (pose) now.set(pose)
      else next.forEach((s, l) => {
        for (let n = 0; n < NODES; n++) for (let c = 0; c < 3; c++) now[3 * (NODES * l + n) + c] = [s.x, s.y, s.z][c] + s.out[c] * s.long * n / (NODES - 1)
      })
      was.set(now)
    },
    /** `dt` seconds of the matter. Whole slices only, so 30 and 60 frames a second agree. */
    move(dt: number, p: Pull) {
      left += dt
      const count = Math.min(MOST, Math.floor(left / H + 1e-6))
      left = Math.min(H, left - count * H)
      if (!count) return
      time += count * H
      for (let l = 0; l < seats.length; l++) for (let n = 1; n < NODES; n++) {
        const i = 3 * (NODES * l + n), x = now[i], y = now[i + 1], z = now[i + 2], a = p.roam * n / NODES
        air[i] = a * Math.sin(.23 * y + 1.3 * time + .17 * z)
        air[i + 1] = .5 * a * Math.sin(.19 * x + .9 * time + .13 * z)
        air[i + 2] = a * Math.cos(.21 * y - 1.1 * time + .15 * x)
      }
      for (let k = 0; k < count; k++) {
        if (k === count - 1) was.set(now)
        step(p, H, .88)
      }
    },
    /** The state between two slices, four floats for each node. */
    write(out: Float32Array) {
      const m = Math.max(0, left / H)
      for (let i = 0, k = 0; i < 3 * NODES * seats.length; i += 3, k += 4) for (let c = 0; c < 3; c++) out[k + c] = was[i + c] + (now[i + c] - was[i + c]) * m
    },
  }
}
