import { coverFit } from './xf'

export const shapes = { rect: 'Rectangle', rounded: 'Rounded', circle: 'Circle', hex: 'Hex' }
export const backgrounds = { camera: 'Camera', scene: 'Scene', color: 'Color' }
export const ranges = {
  x: [0, 1], y: [0, 1], width: [.05, 1], height: [.05, 1],
  radius: [0, .5], feather: [0, .25], zoom: [1, 4],
  panX: [-1, 1], panY: [-1, 1], edge: [-1, 1], softness: [.01, .24],
}
export type Axis = keyof typeof ranges
export type FrameSettings = Record<Axis, number> & {
  shape: keyof typeof shapes
  background: keyof typeof backgrounds
  swatch: string
}
export const defaults: FrameSettings = Object.freeze({
  x: .5, y: .5, width: 1, height: 1, shape: 'rect', radius: .15, feather: 0,
  zoom: 1, panX: 0, panY: 0, background: 'scene', swatch: '#12454A', edge: 0, softness: .15,
})
const fields = Object.keys(defaults) as (keyof FrameSettings)[]

// Interactive edits clamp to the handles' travel. Storage must already be in bounds.
export function validate(f: FrameSettings, strict = false): FrameSettings {
  if (!f || typeof f !== 'object' || Array.isArray(f) || Object.keys(f).length !== fields.length ||
      !fields.every(key => Object.hasOwn(f, key)) ||
      typeof f.shape !== 'string' || !Object.hasOwn(shapes, f.shape) ||
      typeof f.background !== 'string' || !Object.hasOwn(backgrounds, f.background) ||
      typeof f.swatch !== 'string' || !/^#[\da-f]{6}$/i.test(f.swatch)) return defaults
  const next = { ...f }
  for (const key of Object.keys(ranges) as Axis[]) {
    if (!Number.isFinite(f[key])) return defaults
    const [lo, hi] = ranges[key]
    next[key] = Math.max(lo, Math.min(hi, f[key]))
    if (strict && next[key] !== f[key]) return defaults
  }
  return Object.freeze(next)
}

export function parseFrame(raw: string | null | undefined): FrameSettings {
  if (!raw) return defaults
  try {
    return validate(JSON.parse(raw), true)
  } catch {
    return defaults
  }
}

export const sameFrame = (a: FrameSettings, b: FrameSettings) => fields.every(key => a[key] === b[key])

// The same unclipped window drives both the guides and the plate.
export function project(f: FrameSettings, aspect: number, source: number) {
  const round = f.shape === 'circle' || f.shape === 'hex'
  const width = round ? f.height / aspect : f.width
  const box = width * aspect / f.height
  const [u, v] = coverFit(box, 1, source, 1, false)
  return { width, round, box, sx: u / f.zoom, sy: v / f.zoom }
}

export function dragFrame(start: FrameSettings, dx: number, dy: number, aspect: number, source: number, handle: string, crop: boolean): Partial<FrameSettings> {
  const { width, round, sx, sy } = project(start, aspect, source)
  if (crop) {
    const pan = (value: number, delta: number, span: number) => span >= 1 ? value : value - 2 * delta * span / (1 - span)
    return { panX: pan(start.panX, dx / width, sx), panY: pan(start.panY, dy / start.height, sy) }
  }
  if (!handle) return { x: start.x + dx, y: start.y + dy }
  const i = Number(handle.includes('e')) - Number(handle.includes('w'))
  const j = Number(handle.includes('n')) - Number(handle.includes('s'))
  if (round && !(i && j)) return {}
  const height = start.height
  // Bound the translation through the size so a limit never moves the opposite edge.
  const travel = (center: number, direction: number) =>
    direction > 0 ? [-2 * center, 2 * (1 - center)] : [-2 * (1 - center), 2 * center]
  const [xMin, xMax] = travel(start.x, i)
  const [yMin, yMax] = travel(start.y, j)
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
  let dw = i ? clamp(i * dx, Math.max(.05 - width, xMin), Math.min(1 - width, xMax)) : 0
  let dh = j ? clamp(j * dy, Math.max(.05 - height, yMin), Math.min(1 - height, yMax)) : 0
  if (i && j) {
    const w = width * aspect
    const scale = (dx * aspect * i * w + dy * j * height) / (w * w + height * height)
    const min = Math.max(yMin / height, xMin / width, .05 / height - 1, round ? -Infinity : .05 / width - 1)
    const max = Math.min(yMax / height, xMax / width, 1 / height - 1, round ? Infinity : 1 / width - 1)
    const change = clamp(scale, min, max)
    dw = width * change
    dh = height * change
  }
  return { width: round ? start.width : width + dw, height: height + dh,
    x: start.x + i * dw / 2, y: start.y + j * dh / 2 }
}

export function transform(f: FrameSettings, W: number, H: number, source: number, mirror = false) {
  const { width, sx, sy } = project(f, W / H, source)
  const x = (1 - sx) * (1 + f.panX) / 2
  const y = (1 - sy) * (1 - f.panY) / 2
  const dx = sx / (width * W), tx = x + (.5 - f.x / width) * sx
  return [mirror ? -dx : dx, -sy / (f.height * H), mirror ? 1 - tx : tx, y + (.5 + f.y / f.height) * sy]
}
