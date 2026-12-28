import { Euler, Quaternion, Vector3 } from 'three'
import type { Density } from '../scenes/density'

// Anchors go from the near landing to the tip of the inverted flight. Depth is positive into the set.
const bridge = [
  [-2.03, -1.34, 11.8, .06], [-1.94, -.98, 13.5, .12], [-1.42, -.24, 15.2, .39],
  [-.68, .54, 16.9, .54], [.04, 1.39, 18.6, .63], [.71, 2.27, 20.3, .81], [1.35, 3.1, 22, -.77],
]
const lips = 6
const clamp = (v: number) => Math.max(0, Math.min(1, v))

export function paradoxFlight() {
  // Main flight, landing, side, ceiling, bridge and scarlet lips, pierced walls, hidden flight, lintel, void.
  const count = 12 + 1 + 16 + 7 + bridge.length + 5 * lips + 4 + 4 + 12 + 1 + 1
  const centres = new Float32Array(count * 4), sizes = new Float32Array(count * 4), turns = new Float32Array(count * 4)
  const q = new Quaternion(), lip = new Quaternion(), angles = new Euler(), chip = new Vector3()
  let cursor = 0, travel = 0, orbit = 0, placed = 0, reach = 0, gap = 0
  let held = false, roll = 0, snap = 0, peel = 0, push = 0

  function block(kind: number, x: number, y: number, depth: number, w: number, h: number, l: number,
    shade = 1, pitch = 0, yaw = 0, bank = 0) {
    centres[cursor] = x
    centres[cursor + 1] = y
    centres[cursor + 2] = -depth
    centres[cursor + 3] = kind
    sizes[cursor] = w
    sizes[cursor + 1] = h
    sizes[cursor + 2] = l
    sizes[cursor + 3] = shade
    q.setFromEuler(angles.set(pitch, yaw, bank)).toArray(turns, cursor)
    cursor += 4
  }

  function update(m: Density, dt: number, intensity: number) {
    if (m.reset) {
      travel = orbit = placed = reach = gap = roll = snap = peel = push = dt = 0
      held = false
    }
    cursor = 0
    const sub = intensity * m.sub, bass = intensity * m.reese, mid = intensity * m.mid
    const kick = intensity * m.kick, crowd = clamp(intensity * m.density)
    // A held kick cannot lay a second stone. If support falls away, release the far end first.
    if (!held && m.kick > .3 && intensity > 0) {
      placed = Math.min(7, placed + 1)
      gap = 0
    }
    held = m.kick > .3 || (held && m.kick > .14)
    gap += dt
    if (gap > .57) placed = Math.max(0, placed - 3.6 * dt)
    const span = Math.max(5.2 * crowd, Math.min(placed, 1 + 8 * crowd))
    reach += (span - reach) * (1 - Math.exp(-dt * (span > reach ? 19 : 8)))
    snap = Math.max(intensity * m.snare, snap * Math.exp(-dt * 6.2))
    peel = Math.max(intensity * m.hats, peel * Math.exp(-dt * 11))
    orbit += dt * (.32 + .86 * sub + .68 * bass + .42 * mid)
    travel = (travel + dt * (.53 + 1.58 * crowd + 2.74 * kick + 1.24 * sub)) % 1
    const gravity = sub * (.08 + .36 * Math.sin(orbit)) - .18 * bass
    roll += (gravity - roll) * (1 - Math.exp(-dt * 6))
    push += (.4 * reach + .26 * mid - push) * (1 - Math.exp(-dt * 3.6))

    // The nearest riser travels under the eye. Its replacement arrives hidden inside the landing.
    for (let i = 0; i < 12; i++) {
      const d = 1.54 + .86 * (i - travel)
      block(0, -.059 * d - .03, -1.62 - .027 * d, d, 3.64, .44, .94, 1, -.15 - .143 * clamp((8.6 - d) / 4.76))
    }
    block(1, .36, -1.93, 10.83, 5.4, .76, 3.16)

    // A return across the wall rocks about the landing in the moving bass.
    for (let i = 0; i < 16; i++) {
      const t = i / 15, lift = bass * Math.sin(4.3 * t - 2 * orbit) * Math.sin(Math.PI * t)
      block(2, 1.13 + .456 * i, -1.83 + .099 * i + .43 * lift, 10.71 + .067 * i - lift,
        .476, .66, 3.06 + .73 * crowd, 1 - .32 * t, 0, .13 * lift, -.31 * lift)
    }

    // The overhead flight swings from the far socket. Each riser takes a little more of the snare.
    const arc = .47 * snap + .21 * mid * Math.sin(orbit * 2.1) - .54 * roll
    for (let i = 0; i < 7; i++) {
      const d = 5.4 + 1.58 * i + .148 * i * i
      const length = 1.75 + .296 * i, swing = arc * (1 - i / 6)
      block(3, .86 + .03 * d + 2.24 * swing, 2.86 + .035 * d, d + length / 2,
        2.33, .65, length + .06, 1, .134, -.25 * swing, swing)
    }

    for (let i = 0; i < bridge.length; i++) {
      const [cx, cy, d, angle] = bridge[i]
      const loose = 1 - clamp(reach - i)
      const drift = Math.sin(1.92 * i + orbit * 1.4)
      const rocking = loose * (.29 + .78 * mid) * drift
      const shock = kick * Math.exp(-1.6 * Math.abs(i + .5 - reach))
      const x = cx + .96 * rocking + .42 * bass * Math.sin(orbit * 2 - i)
      const y = cy + .24 * rocking - .36 * shock
      const depth = d + .7 * rocking - .48 * shock
      const pitch = -.026 + .16 * rocking + .17 * shock
      const yaw = -angle * (.55 + .63 * loose) + .72 * rocking + .22 * bass * drift
      const bank = .57 * rocking + roll * (i / 3 - 1)
      const width = 2.76 - .105 * i, height = .41 - .021 * i
      const length = 1.65 - .61 * loose
      block(4, x, y, depth, width, height, length, 1, pitch, yaw, bank)
      if (i < 2) continue
      lip.copy(q)
      for (let j = 0; j < lips; j++) {
        const shift = peel * (.34 + .32 * Math.sin(orbit * 5 + i * 1.6 + j * 3))
        const u = (j + .5) / lips - .5
        chip.set(u * (width + 1.76 * shift), height * .22 + .48 * shift, length / 2 + .02 + .91 * shift)
          .applyQuaternion(lip)
        block(5, x + chip.x, y + chip.y, depth - chip.z, width / lips * .99, height * .58, .056,
          1, pitch + .47 * shift, yaw, bank + u * shift)
      }
    }

    // Four solids per wall leave real holes. The small flight is behind the right-hand reveal.
    const lean = -.414
    function left(y: number, height: number, depth: number, length: number) {
      block(6, -6.23 * Math.cos(lean) - y * Math.sin(lean), -6.23 * Math.sin(lean) + y * Math.cos(lean),
        depth, 1, height, length, 1, 0, 0, lean)
    }
    left(4.4, 18, 7.7, 9.4)
    left(-11.1, 8, 7.7, 9.4)
    left(-5.85, 2.5, 6.55, 7.1)
    left(-5.85, 2.5, 12.28, .24)
    block(7, 8.33, -8, 22.5, .9, 20, 39)
    block(7, 8.33, 13.2, 22.5, .9, 15, 39)
    block(7, 8.33, 3.85, 7.65, .9, 3.7, 9.3)
    block(7, 8.33, 3.85, 29.6, .9, 3.7, 24.8)
    for (let i = 0; i < 12; i++) {
      block(8, 10.85, 1.8 + .24 * i + .44 * mid, 22.54 - .66 * i, 3.23, .75, .69, .93 - .047 * i)
    }
    block(9, 2.79, 4.14, 7.34, 10.49, 1.15, 6.54)
    block(10, 0, 0, 48, 176, 116, .1)

    const eyeX = (.16 + .39 * crowd) * Math.sin(orbit * .89) + .37 * roll
    return { eyeX, push, roll, reach }
  }
  return { count, centres, sizes, turns, update }
}
