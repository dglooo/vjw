import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import type { Density } from '../scenes/density'

export const focal = 1510
const point = (x: number, y: number, d: number) =>
  new Vector3((x - 836) * d / focal, (470 - y) * d / focal, -d)

// The two cut ends of each strut in the 1672 × 941 composition, with their own camera depths.
const beams = [
  [40, 156, 1280, 493, 337, 1930, 58, -.52],
  [42, 744, 1300, 522, 637, 2010, 64, .34],
  [354, 887, 1240, 654, 206, 1780, 78, -.51],
  [515, 63, 1180, 1005, 437, 2020, 67, -.58],
  [1634, 140, 1350, 1012, 360, 2300, 68, .49],
  [1612, 867, 1230, 932, 563, 1920, 76, -.45],
  [1084, 353, 1350, 820, 691, 1850, 55, .53],
  [414, 630, 2170, 561, 334, 2460, 53, .28],
].map(([x, y, d, u, v, e, width, roll]) => {
  const a = point(x, y, d), b = point(u, v, e)
  const axis = b.clone().sub(a).normalize()
  return {
    d, e, roll, center: a.clone().lerp(b, .5), axis, scale: new Vector3(a.distanceTo(b), width, width),
    normal: new Vector3(-axis.y, axis.x, 0).normalize(),
  }
})

// A pin stays in the local frame of the same beam through its whole stroke.
function pin(beam: number, side: number, t: number) {
  const { d, e, roll } = beams[beam]
  const u = t * d / (e * (1 - t) + t * d)
  return { beam, local: new Vector3(u - .5, side * .516, roll * side > 0 ? .2 : .51) }
}

function bank(fan: number, count: number, a: number, sideA: number, a0: number, a1: number,
  b: number, sideB: number, b0: number, b1: number) {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1)
    return {
      a: pin(a, sideA, a0 + t * (a1 - a0)), b: pin(b, sideB, b0 + t * (b1 - b0)),
      fan: fan + t * .999, threshold: i % 3 === 0 ? -.2 : .09 + .39 * (i * .618034 % 1),
    }
  })
}

const strings = [
  ...bank(0, 43, 4, 1, .058, .69, 5, -1, .237, .744),
  ...bank(0, 10, 6, 1, .113, .414, 5, -1, .757, .876),
  ...bank(1, 34, 1, 1, .068, .752, 3, -1, .239, .019),
  ...bank(2, 34, 3, 1, .224, .866, 4, -1, .466, .664),
  ...bank(3, 10, 0, -1, .068, .348, 1, 1, .5, .805),
  ...bank(3, 19, 0, -1, .378, .756, 7, 1, .073, .984),
  ...bank(3, 10, 0, -1, .776, .933, 2, 1, .783, .978),
  ...bank(4, 31, 2, -1, .043, .544, 5, 1, .398, .634),
]

export function braceField() {
  const matrices = beams.map(() => new Matrix4())
  const start = new Float32Array(strings.length * 4), end = new Float32Array(start.length)
  const plucks = new Float32Array(10), ripple = new Float32Array(3)
  const x = new Vector3(), y = new Vector3(), z = new Vector3(), p = new Vector3()
  const rotation = new Quaternion(), turn = new Euler()
  let phase = 0, kick = 0, snare = 0, hats = 0, sub = 0, next = 0

  function update(m: Density, dt: number, force: number) {
    if (m.reset) {
      phase = kick = snare = hats = sub = next = dt = 0
      plucks.fill(0)
      ripple.fill(0)
    }

    for (let i = 0; i < plucks.length; i += 2) plucks[i] = Math.min(1, plucks[i] + dt)
    if (m.snare > .22 && m.snare - snare > .11) {
      plucks[next] = 0
      plucks[next + 1] = m.snare * force
      next = (next + 2) % plucks.length
    }
    ripple[0] = Math.min(1, ripple[0] + dt)
    if (m.hats > .16 && m.hats - hats > .075) {
      ripple[0] = 0
      ripple[1] = m.hats * force
      ripple[2] = (ripple[2] + 2) % 5
    }
    snare = m.snare
    hats = m.hats
    phase += dt * (.64 + force * (m.mid + .7 * m.reese + m.density))
    kick += (m.kick - kick) * (1 - Math.exp(-dt * (m.kick > kick ? 39 : 8)))
    sub += (m.sub - sub) * (1 - Math.exp(-dt * 9))
    const bass = sub * force, open = force * kick
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i]
      const sign = i % 2 ? -1 : 1
      const sway = Math.sin(phase + 1.67 * i)
      const tilt = .04 * Math.cos(.83 * phase) + sign * .094 * bass
      const yaw = .052 * Math.sin(.72 * phase) + .094 * m.reese * sign * force
      const spin = (.015 + .053 * bass) * sway + sign * .023 * open
      rotation.setFromEuler(turn.set(tilt, yaw, spin))
      x.copy(b.axis).applyQuaternion(rotation)
      y.copy(b.normal).applyAxisAngle(b.axis, b.roll + .12 * sway + sign * .21 * bass).applyQuaternion(rotation)
      z.crossVectors(x, y)
      p.copy(b.center)
      p.x += Math.sign(p.x) * (26 * open + 9 * sway)
      p.y += Math.sign(p.y) * 17 * open + 8 * Math.cos(phase + i) + sign * 14 * bass
      p.z += sign * (33 * open + 38 * bass)
      matrices[i].makeBasis(x, y, z).scale(b.scale).setPosition(p)
    }

    for (let i = 0; i < strings.length; i++) {
      const { a, b, fan, threshold } = strings[i]
      p.copy(a.local).applyMatrix4(matrices[a.beam]).toArray(start, i * 4)
      p.copy(b.local).applyMatrix4(matrices[b.beam]).toArray(end, i * 4)
      start[i * 4 + 3] = fan
      const t = Math.min(1, Math.max(0, (m.density - threshold) / .2))
      end[i * 4 + 3] = t * t * (3 - 2 * t)
    }
  }
  return { matrices, start, end, plucks, ripple, update }
}
