// ШОРОХ · leaves and fir boughs, painted once into mask textures. The stand of pines is two instanced batches.
import {
  BufferGeometry, DataTexture, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, RGBAFormat,
} from 'three'
import { stands } from './shots'

function seeded(state: number) {
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
}
function board(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d', { willReadFrequently: true })!
}
function mask(w: number, h: number, layers: Uint8ClampedArray[], anisotropy: number) {
  const data = new Uint8Array(4 * w * h)
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 4; k++) data[4 * i + k] = (layers[k] ?? layers[0])[4 * i]
  const t = new DataTexture(data, w, h, RGBAFormat)
  t.minFilter = LinearMipmapLinearFilter
  t.magFilter = LinearFilter
  t.generateMipmaps = true
  t.anisotropy = anisotropy
  t.needsUpdate = true
  return t
}

// Half outlines, stem at −.44, tip at .46. The right side mirrors with a little disorder.
const maple = [[.015, -.2], [.1, -.27], [.27, -.25], [.21, -.17], [.3, -.12], [.42, -.02], [.33, .0], [.44, .15], [.32, .13], [.3, .19], [.17, .1], [.15, .17],
  [.21, .29], [.12, .28], [.1, .35], [0, .47]]
const width = [
  undefined,
  (t: number) => .25 * Math.sin(Math.PI * t ** .82) ** .85 * (1 + .05 * Math.abs(Math.sin(t * 44))),
  (t: number) => .23 * Math.sin(Math.PI * t ** 1.15) ** .7 * (1 + .34 * Math.cos(t * 27)),
  (t: number) => .115 * Math.sin(Math.PI * t ** .9) ** .8 * (1 + .04 * Math.abs(Math.sin(t * 61))),
]

/** Eight dead leaves in 4 × 2 cells. R the blade, G what it lets through, B and A the blade out of focus. */
export function paintLeaves(anisotropy: number) {
  const S = 256, rand = seeded(911), blade = board(4 * S, 2 * S), glass = board(4 * S, 2 * S)
  blade.fillStyle = glass.fillStyle = '#000'
  blade.fillRect(0, 0, 4 * S, 2 * S)
  glass.fillRect(0, 0, 4 * S, 2 * S)
  for (let k = 0; k < 8; k++) {
    const kind = [0, 1, 2, 3, 0, 1, 2, 1][k], torn = k > 3
    const edge: number[][] = []
    for (const side of [1, -1]) {
      const half: number[][] = []
      if (kind === 0) for (let i = 1; i < maple.length; i++) for (let j = 0; j < 7; j++) {
        // Hollow bays between the teeth, a margin that has dried unevenly.
        const t = j / 7, [ax, ay] = maple[i - 1], [bx, by] = maple[i], bow = .1 * Math.sin(Math.PI * t)
        half.push([side * (ax + (bx - ax) * t - bow * Math.abs(by - ay) + .007 * (rand() - .5)), ay + (by - ay) * t + .01 * (rand() - .5)])
      }
      else for (let i = 0; i <= 60; i++) half.push([side * width[kind]!(i / 60) * (1 + .05 * (rand() - .5)), -.32 + .78 * i / 60])
      edge.push(...(side > 0 ? half : half.reverse()))
    }
    const outline = new Path2D()
    edge.forEach(([x, y], i) => outline[i ? 'lineTo' : 'moveTo'](x, y))
    outline.closePath()
    for (const c of [blade, glass]) {
      c.save()
      c.translate((k % 4 + .5) * S, (Math.floor(k / 4) + .5) * S)
      c.scale(S, S)
      c.lineCap = c.lineJoin = 'round'
    }
    blade.fillStyle = blade.strokeStyle = '#fff'
    blade.fill(outline)
    blade.lineWidth = .017
    blade.beginPath()
    blade.moveTo(0, -.3)
    blade.quadraticCurveTo(.01, -.38, .035 * (rand() - .5) + .02, -.47)
    blade.stroke()

    glass.save()
    glass.clip(outline)
    glass.fillStyle = 'rgb(196,196,196)'
    glass.fillRect(-.5, -.5, 1, 1)
    // Rot, worn patches and a dry rim.
    for (let i = 0; i < 70; i++) {
      const x = rand() - .5, y = rand() - .5, r = .015 + .13 * rand() ** 2.4, dark = rand() < .62
      const spot = glass.createRadialGradient(x, y, 0, x, y, r), v = dark ? 20 : 255
      spot.addColorStop(0, `rgba(${v},${v},${v},${dark ? .75 : .5})`)
      spot.addColorStop(.55, `rgba(${v},${v},${v},${dark ? .42 : .25})`)
      spot.addColorStop(1, `rgba(${v},${v},${v},0)`)
      glass.fillStyle = spot
      glass.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    glass.strokeStyle = 'rgba(20,20,20,.5)'
    glass.lineWidth = .035
    glass.stroke(outline)
    const vein = (x0: number, y0: number, x1: number, y1: number, w: number, a: number, sag = 0) => {
      glass.strokeStyle = `rgba(10,10,10,${a})`
      glass.lineWidth = w
      glass.beginPath()
      glass.moveTo(x0, y0)
      glass.quadraticCurveTo((x0 + x1) / 2 + sag, (y0 + y1) / 2 - Math.abs(sag), x1, y1)
      glass.stroke()
    }
    const rib = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      vein(x0, y0, x1, y1, .0125, .95)
      const dx = x1 - x0, dy = y1 - y0
      for (let i = 1; i < n; i++) for (const s of [-1, 1]) {
        const t = (i + .3 * s * rand()) / n, l = (kind ? .29 : .17) * (1 - .75 * t), a = .72 + .16 * rand()
        const px = x0 + dx * t, py = y0 + dy * t, m = Math.hypot(dx, dy)
        const ex = px + l * (dx / m * Math.cos(a) - s * dy / m * Math.sin(a)), ey = py + l * (dy / m * Math.cos(a) + s * dx / m * Math.sin(a))
        vein(px, py, ex, ey, .0062, .72, .012 * s)
        for (let j = 1; j < 6; j++) {
          const f = j / 6, qx = px + (ex - px) * f, qy = py + (ey - py) * f
          vein(qx, qy, qx + .05 * (rand() - .5) + .03 * dx / m, qy + .05 * (rand() - .5) + .035 * dy / m, .0026, .5)
        }
      }
    }
    if (kind) rib(0, -.33, 0, .44, kind === 3 ? 17 : 11)
    else for (const [x, y] of [[0, .45], [.42, .14], [-.42, .14], [.27, -.24], [-.27, -.24]]) rib(0, -.21, x, y, 7)
    glass.restore()

    blade.globalCompositeOperation = 'source-over'
    blade.fillStyle = '#000'
    // Insects and frost: small holes everywhere, whole bites out of the last four.
    for (let i = 0; i < (torn ? 15 : 6); i++) {
      const bite = torn && i < 3, r = bite ? .05 + .09 * rand() : .006 + .017 * rand()
      const at = edge[Math.floor(rand() * edge.length)], f = bite ? .98 : rand() * .85
      blade.beginPath()
      for (let j = 0; j < 9; j++) {
        const a = j * .7, q = r * (.65 + .6 * rand())
        blade.lineTo(at[0] * f + q * Math.cos(a), at[1] * f + q * Math.sin(a) * 1.3)
      }
      blade.fill()
    }
    blade.restore()
    glass.restore()
  }
  const read = (c: CanvasRenderingContext2D) => c.getImageData(0, 0, 4 * S, 2 * S).data
  const soft = (px: number) => {
    const c = board(4 * S, 2 * S)
    c.filter = `blur(${px}px)`
    c.drawImage(blade.canvas, 0, 0)
    return read(c)
  }
  return mask(4 * S, 2 * S, [read(blade), read(glass), soft(9), soft(24)], anisotropy)
}

/** Four boughs, one per row: heavy fir, thin fir, a hanging spray and a dead limb. They grow from the left edge. */
export function paintBoughs(anisotropy: number) {
  const W = 1024, H = 256, rand = seeded(4177), c = board(W, 4 * H)
  c.fillStyle = '#000'
  c.fillRect(0, 0, W, 4 * H)
  c.strokeStyle = '#fff'
  c.lineCap = 'round'
  for (let row = 0; row < 4; row++) {
    c.save()
    c.beginPath()
    c.rect(0, row * H + 3, W - 4, H - 6)
    c.clip()
    c.translate(0, (row + .5) * H)
    const bend = (x: number) => 16 * Math.sin(x * .006 + row * 2) - 10
    const fine: number[] = [], twigs = [38, 26, 34, 14][row]
    c.lineWidth = 11
    for (let x = 0; x < 960; x += 24) {
      c.lineWidth = 1.5 + 9 * (1 - x / 960)
      c.beginPath()
      c.moveTo(x, bend(x))
      c.lineTo(x + 25, bend(x + 25))
      c.stroke()
    }
    // Every twig is a dense brush of needles, hangs under its own weight and carries smaller ones.
    const grow = (x: number, y: number, dir: number, length: number, order: number) => {
      const n = Math.ceil(length / 6)
      for (let j = 0; j < n; j++) {
        const f = j / n
        dir += .09 * (rand() - .5) + (-Math.PI / 2 - dir) * (row === 3 ? .003 : .011 + .01 * order)
        const nx = x + 6 * Math.cos(dir), ny = y + 6 * Math.sin(dir)
        c.lineWidth = (row === 3 ? 4.2 : 2.8 - order) * (1 - .75 * f)
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(nx, ny)
        c.stroke()
        if (row < 3) for (const side of [-1, 1]) {
          const b = dir + side * (.3 + .55 * rand()), q = (11 + 12 * rand()) * (1 - .4 * f)
          fine.push(x, y, x + q * Math.cos(b), y + q * Math.sin(b))
        }
        if (order < 1 && n - j > 6 && rand() < (row === 3 ? .12 : .19)) {
          grow(x, y, dir + (rand() < .5 ? -1 : 1) * (.45 + .5 * rand()), (length - 6 * j) * (.35 + .4 * rand()), 1)
        }
        x = nx
        y = ny
      }
    }
    for (let i = 0; i < twigs; i++) {
      const t = ((i + rand()) / twigs) ** .9, x0 = 12 + 940 * t, down = rand() < .56
      const reach = ([150, 122, 150, 125][row] * (1 - t) ** .5 + 24) * (.45 + .7 * rand()) * (down ? 1 : .78)
      grow(x0, bend(x0), (down ? -1 : 1) * (.35 + (row === 2 ? .9 : .6) * rand()), reach, 0)
    }
    c.lineWidth = 1.9
    c.beginPath()
    for (let i = 0; i < fine.length; i += 4) {
      c.moveTo(fine[i], fine[i + 1])
      c.lineTo(fine[i + 2], fine[i + 3])
    }
    c.stroke()
    c.restore()
  }
  return mask(W, 4 * H, [c.getImageData(0, 0, W, 4 * H).data], anisotropy)
}

/** One leaf blade: `n` × `m` cells over a unit square. */
export function blade(n: number, m: number, count: number) {
  const g = new InstancedBufferGeometry(), pos: number[] = [], index: number[] = []
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const k = pos.length / 3
    pos.push(i / n - .5, j / m - .5, 0)
    if (i && j) index.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
  }
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  g.instanceCount = count
  return g
}

export type Tree = readonly [x: number, z: number, radius: number, height: number]
/** The stand around the clearing. It leaves the avenue open and never grows where a lens will stand. */
export function plant(count: number): Tree[] {
  const rand = seeded(30122026), lens = stands(), out: Tree[] = []
  // Nothing touches the lens or stands in the middle of the view on its way to the body.
  const free = (x: number, z: number, r: number) => lens.every(([ex, ez, ax, az]) => {
    const span = Math.hypot(ax - ex, az - ez), dx = (ax - ex) / span, dz = (az - ez) / span
    const along = (x - ex) * dx + (z - ez) * dz, across = Math.abs((x - ex) * dz - (z - ez) * dx)
    return along < -r - 1.05 || along > .7 * span + 1 || across > r + 1.05 + .27 * Math.max(0, along)
  })
  // Close trunks that slide across the body when the lens travels, and saplings that give it its size.
  for (const t of [[8.7, 6.2, .5, 27], [-9.4, 4.4, .56, 30], [5.4, -9.6, .42, 25], [-6.4, -8.8, .5, 29], [11.6, -3.2, .6, 31], [-12.2, -2.4, .47, 27],
    [8.2, 21.6, .52, 28], [-8.6, 25.4, .6, 30], [9.6, 37.5, .5, 27], [-9.9, 41.2, .55, 29], [13.2, 12.8, .62, 31], [-13.8, 13.6, .57, 30],
    [7.2, 3.1, .07, 4.4], [-7.6, 7.3, .06, 3.6], [9.9, 9.4, .09, 5.8], [-10.8, 9.2, .08, 5.1], [-5.9, 14.2, .05, 2.9]] as const) {
    if (free(t[0], t[1], t[2])) out.push(t)
  }
  for (let i = 0; out.length < count && i < count * 30; i++) {
    const a = rand() * 2 * Math.PI, r = 10.5 + 74 * rand() ** .8, x = r * Math.sin(a), z = r * Math.cos(a)
    const small = rand() < .16, radius = small ? .06 + .08 * rand() : .26 + .36 * rand() ** 1.5
    if (z > 0 && Math.abs(x) < 6.6 + .085 * z) continue
    if (out.some(t => Math.hypot(t[0] - x, t[1] - z) < 1.5 + 2 * (t[2] + radius)) || !free(x, z, radius)) continue
    out.push([x, z, radius, small ? 4 + 5 * rand() : 21 + 12 * rand()])
  }
  return out
}

export function wood(trees: readonly Tree[], tile: boolean) {
  const trunk = new InstancedBufferGeometry(), boughs = new InstancedBufferGeometry()
  const seat = new InstancedBufferAttribute(new Float32Array(trees.flat()), 4)
  const grid = (g: InstanceType<typeof BufferGeometry>, cards: number, n: number, m: number) => {
    const pos: number[] = [], index: number[] = []
    for (let c = 0; c < cards; c++) for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const k = pos.length / 3
      pos.push(i / n, j / m, c * 46 / cards)
      if (i && j) index.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
    }
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setAttribute('tree', seat)
    g.setIndex(index)
  }
  grid(trunk, 1, tile ? 7 : 18, tile ? 10 : 26)
  grid(boughs, tile ? 14 : 46, 5, 1)
  trunk.instanceCount = boughs.instanceCount = trees.length
  return { trunk, boughs }
}
