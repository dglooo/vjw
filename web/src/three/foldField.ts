import { Vector3 } from 'three'
import type { Density } from '../scenes/density'

type Point = InstanceType<typeof Vector3>
const rows = 18, columns = 30, leaves = [7, 10, 13, 15], blade = 12, chips = 82
const lengths = [1.72, 3.37, 4.95, 4.42]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const points = (n: number) => Array.from({ length: n }, () => new Vector3())

// One instance per metal facet. Adjacent folds share exact hinge endpoints. Each fourth
// component describes a face to the shader (mountain/valley, lip, steepness, kind).
export function foldField(seed: Uint8Array) {
  const count = rows * columns + 4 * leaves.length + rows - blade + 2 * chips
  const corners = Array.from({ length: 4 }, () => new Float32Array(count * 4))
  const sheet = Array.from({ length: columns + 1 }, () => points(rows + 1))
  const edge = sheet[columns], wing = points(10), spine = points(rows + 1)
  const [left, right, top, bottom, knee, tip] = points(6)
  let offset = 0, phase = 0, wind = 0, roll = 0

  function quad(a: Point, b: Point, c: Point, d: Point, x: number, y: number, steep: number, kind: number) {
    a.toArray(corners[0], offset)
    b.toArray(corners[1], offset)
    c.toArray(corners[2], offset)
    d.toArray(corners[3], offset)
    corners[0][offset + 3] = x
    corners[1][offset + 3] = y
    corners[2][offset + 3] = steep
    corners[3][offset + 3] = kind
    offset += 4
  }

  function update(m: Density, dt: number, force: number) {
    if (m.reset) phase = wind = roll = 0
    offset = 0
    const kick = force * m.kick, snap = force * m.snare, sub = force * m.sub
    const buzz = force * m.reese, mid = force * m.mid, hats = force * m.hats
    const crowd = Math.min(1, force * m.density)
    phase += dt * (1.26 + 2.3 * sub + 2.5 * kick + 1.2 * mid)
    wind += dt * (.19 + .48 * crowd + 1.37 * hats + .75 * snap)
    roll += dt * (.52 + 2.2 * buzz + 1.3 * sub)

    // Open progressively more of the left rail. The kick drives a local travelling pinch.
    for (let i = 0; i <= columns; i++) {
      const col = i - 12, u = col / 18
      const x = Math.max(0, Math.min(1, 1.12 * u - .28 * (1 - crowd) + .073 * Math.sin(roll - 3 * u)))
      const rise = x * x * (3 - 2 * x)
      const dx = u - (1 - m.kick) * 1.35
      const pinch = kick * Math.exp(-25 * dx * dx)
      const backX = -4.29 + col * (col < 0 ? .62 : .352)
      const nearX = -1.95 + (col < 0 ? .39 * col : u * (1.57 + 1.62 * u))
      const crest = 3.54 * (.46 + .36 * crowd + .12 * sub) * rise
      const rail = sheet[i]
      for (let r = 0; r <= rows; r++) {
        const v = r / rows, p = v * (.59 + .41 * v), arch = 4 * p * (1 - p)
        const wave = Math.sin(phase - .53 * i + 2.3 * p)
        const twist = Math.sin(.92 * i - 2.4 * roll - 2 * p)
        const crush = .76 * pinch + (.18 + .32 * buzz) * twist
        const angle = Math.min(1, 2.72 * rise)
        const mountain = (i & 1) === 0
        const lip = (r & 1) === 0
        // Alternating row offsets turn from a broad flat zigzag into a thin upright pleat.
        const step = mix(.86 - .35 * p, .026 - .08 * p, angle)
        const dip = mix(.055 + .31 * angle, .14 + .83 * angle, p) + arch * angle * (.47 + .23 * mid)
        const shear = -.92 * dx * pinch + .055 * wave + .15 * Math.sin(roll + p * 2) * (1 + sub)
        const px = mix(backX, nearX, p) + (lip ? 0 : step) + angle * shear
        const py = mix(1.28 + crest, -2.44, p) - (mountain ? 0 : dip)
          + wave * (.049 + .122 * angle + .063 * mid) + angle * crush
          + (lip ? 0 : .064 + .105 * angle) + arch * rise * .38
        const pz = -18 + p * 12 + (mountain ? .38 * angle : -.18) + (lip ? .14 : 0)
          + rise * arch * (.52 + .42 * sub + .19 * wave)
        rail[r].set(px, py, pz)
        if (i && r) {
          const prev = sheet[i - 1]
          quad(prev[r - 1], rail[r - 1], prev[r], rail[r], i & 1, r & 1, angle, 0)
        }
      }
    }

    // Each split leaf is still welded to a different pair of edge vertices.
    for (let j = 0; j < leaves.length; j++) {
      const r = leaves[j], root = edge[r]
      wing[0].copy(root)
      wing[1].copy(edge[r + 1])
      const reach = -root.z / 18 * lengths[j] * (.57 + .51 * crowd + .17 * snap)
      const lean = .57 + .11 * Math.sin(.86 * phase + 1.65 * j) + .11 * snap * (2 - j)
      const bend = .1 * Math.cos(roll - j) + .12 * mid
      for (let k = 1; k <= 4; k++) {
        const n = k * 2, t = k / 4, hinge = (k & 1) ? -.057 : .047
        const x = root.x + reach * (t + (k === 4 ? 0 : hinge))
        const y = root.y + reach * (lean * Math.min(1, 1.35 * t) + (k < 4 ? bend * hinge * 5 : .014))
        const z = root.z + reach * (t * .24 + hinge * 2)
        const w = reach * (k === 4 ? .006 : .13 + .025 * Math.sin(phase + k + j))
        wing[n].set(x, y, z)
        wing[n + 1].set(x + w * .64, y - w, z - w * (1.4 + snap))
        quad(wing[n - 2], wing[n], wing[n - 1], wing[n + 1], k & 1, (k + j) & 1, 1, 1)
      }
    }
    // The foremost crease folds across the open leaves towards the lens.
    tip.set(2.42 + .27 * snap + .22 * Math.sin(roll), -2.16, -5.52)
    for (let r = blade; r <= rows; r++) {
      spine[r].lerpVectors(edge[blade], tip, (r - blade + .02) / (rows - blade + .02))
      if (r > blade) quad(edge[r - 1], spine[r - 1], edge[r], spine[r], 0, r & 1, 1, 3)
    }

    // Two facets per chip, tumbling about the long crease. Recycle behind the sheet.
    for (let i = 0; i < chips; i++) {
      const n = 8 * i, lane = seed[n + 1] / 127.5 - 1
      const t = (seed[n] / 256 + wind * (.62 + seed[n + 2] / 288)) % 1
      const travel = t * (.62 + .38 * t)
      const z = -19 + seed[n + 3] / 30 + travel * 4.2, plane = -z / 18
      const x = (.75 + 10.3 * travel) * plane
      const y = (1.02 + lane * (.87 + 5.74 * travel) + .38 * Math.sin(8 * t + n)
        + .39 * hats * (1 - t)) * plane
      const burst = .33 * snap * (1 - .6 * lane) + .34 * hats * (1 + .6 * lane)
      const size = plane * (.145 + .58 * (seed[n + 4] / 255) ** 3)
        * (.12 + .8 * crowd + burst + .32 * (seed[n + 5] / 255) ** 8) * (.46 + .71 * t)
      const spin = seed[n + 6] + wind * (1.6 + seed[n + 7] / 31)
      const a = lane * .49 + .28 * Math.sin(spin * .72)
      const dx = size * Math.cos(a), dy = size * Math.sin(a)
      const w = .31 * Math.cos(spin), depth = size * .31 * Math.sin(spin)
      left.set(x - dx, y - dy, z)
      right.set(x + dx, y + dy, z)
      top.set(x - .39 * dx - w * dy, y - .39 * dy + w * dx, z + depth - .13 * size)
      knee.set(x + .61 * dx - .37 * w * dy, y + .61 * dy + .37 * w * dx, z + .37 * depth)
      bottom.set(x + .29 * dx + w * dy, y + .29 * dy - w * dx, z - depth - .13 * size)
      tip.set(x - .68 * dx + .37 * w * dy, y - .68 * dy - .37 * w * dx, z - .37 * depth)
      quad(left, right, top, knee, 0, 0, 1, 2)
      quad(left, right, tip, bottom, 1, 1, 1, 2)
    }
  }
  return { count, corners, update }
}
