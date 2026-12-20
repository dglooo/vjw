// Fragment-local data. The score validates portrait / preset against its scene first.
export const targets = ['eyeOrbit', 'phaserDepth', 'scanlines', 'vignette'] as const
export const sources = ['hats', 'kick', 'snare', 'fixed', 'off'] as const
export type Target = typeof targets[number]
export type Source = typeof sources[number]
export interface Point { at: number; source: Source; amount: number }
export interface Track<P extends Point = Point> { unit: 'ms' | 'tick'; points: P[] }
export type Maps = {
  eyeOrbit?: Track<Point & { speed: number }>
} & Partial<Record<Exclude<Target, 'eyeOrbit'>, Track>>

export const MAX_POINTS = 128, MAX_MS = 3599999, TICKS_PER_BAR = 16, MIN_SPEED = .05, MAX_SPEED = 2
const trackFields = ['unit', 'points']
const pointFields = ['at', 'source', 'amount']
const orbitFields = [...pointFields, 'speed']
export const mapFields = [...targets, ...trackFields, ...orbitFields]

export function compatible(target: Target, fragment: { portrait?: unknown; preset?: unknown; stageFx?: unknown }) {
  return target === 'eyeOrbit' || target === 'phaserDepth'
    ? fragment.portrait === 'phrase' && fragment.preset === 'Phaser'
    : fragment.stageFx === target
}

const record = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null)
const between = (x: unknown, low: number, high: number): x is number =>
  typeof x === 'number' && x >= low && x <= high

export function mapsError(fragment: Record<string, unknown>, bars: number): string | null {
  const maps = fragment.maps
  if (!record(maps) || !Object.keys(maps).length) return 'нужен хотя бы один параметр'
  for (const [name, track] of Object.entries(maps)) {
    const target = targets.find(t => t === name)
    if (!target) return 'неизвестный параметр ' + name
    if (!compatible(target, fragment)) return target + ' · параметр недоступен в этом режиме'
    if (!record(track) || Object.keys(track).some(k => !trackFields.includes(k))) return target + ' · неверные поля'
    const { unit, points } = track
    if (unit !== 'tick' && unit !== 'ms') return target + ' · нужна единица tick или ms'
    if (!Array.isArray(points) || !points.length || points.length > MAX_POINTS || Object.keys(points).length !== points.length)
      return target + ' · нужно от 1 до ' + MAX_POINTS + ' точек'
    let previous = -1
    const fields = target === 'eyeOrbit' ? orbitFields : pointFields
    for (const [i, point] of points.entries()) {
      const where = target + ' · точка ' + (i + 1) + ' · '
      if (!record(point) || Object.keys(point).some(k => !fields.includes(k))) return where + 'неверные поля'
      const { at, source, amount, speed } = point
      if (typeof at !== 'number' || !Number.isSafeInteger(at) || at <= previous ||
        (unit === 'ms' ? at > MAX_MS : at / TICKS_PER_BAR >= bars)) return where + 'проверьте время и порядок'
      if (!sources.some(s => s === source)) return where + 'неизвестный источник'
      if (!between(amount, 0, 1)) return where + 'нужна величина от 0 до 1'
      if (target === 'eyeOrbit' && !between(speed, MIN_SPEED, MAX_SPEED)) return where + 'проверьте скорость'
      previous = at
    }
  }
  return null
}

/** A validated track holds its latest mapping. Before the first point keep the original setting. */
export function lastPoint<P extends Point>(track: Track<P> | undefined, bars: number, seconds: number): P | undefined {
  return track?.points.findLast(p => track.unit === 'ms' ? p.at / 1000 <= seconds : p.at / TICKS_PER_BAR <= bars)
}
