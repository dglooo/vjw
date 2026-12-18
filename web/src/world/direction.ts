import { directionCast, parseDirection, type Direction, type Vec3, type WorldSpec } from './spec'

export const directionInstructions = [
  'Reply only with JSON {v:1,ticket,cue:"manual"|"phrase8",keys:[{beat,anchor,yaw,lift,distance,fov},…]}. Echo the ticket. Maximum 8192 UTF-8 bytes.',
  'Give 4–10 keys in strictly increasing whole beats. Include 0 and 32. Use only offered anchors.',
  'Cast lists width, height, depth in lead heights. Lead and runner aim at body centers, pair at their midpoint, eye at a calibrated portrait. Crossing gives the staged pass in beats.',
  'Yaw −60..60° from the side, positive toward the muzzle on Night Shift or toward +X from +Z otherwise. Lift −0.5..1 above aim and horizontal distance 0.6..12 in lead heights. Vertical FOV 25..65°.',
  'Repeat identical spatial fields with changed FOV for a stationary lens move.',
].join('\n')

export interface DirectionBinding {
  scene: string
  layer: number
  generation: number
  owner: number
  runtime: object
  spec: WorldSpec
  width: number
  height: number
  // Stable scaled local dimensions, indexed by ready instance ID.
  sizes: ReadonlyMap<string, Vec3>
}

export function snapshot(binding: DirectionBinding | null) {
  if (!binding) throw Error('Select a ready World')
  const { scene, layer, generation, owner, runtime, spec, width, height, sizes } = binding
  const aspect = width / height
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || aspect < .25 || aspect > 4)
    throw Error('Unsupported viewport')
  const { actors, anchors, staged } = directionCast(spec)
  if (!actors.length || actors.length > 2) throw Error('Show one or two models')
  const dimensions = actors.map(actor => {
    const size = sizes.get(actor.id)
    if (!size || size.length !== 3 || !Array.from(size).every(n => Number.isFinite(n) && n >= 0) || !(size[1] > 0))
      throw Error('Wait for visible models to load')
    return size
  })
  const unit = dimensions[0][1]
  const quantize = (n: number) => Math.round(Math.min(32, n / unit) * 100) / 100
  const cast = dimensions.map(([w, h, d]) => [quantize(w), quantize(h), quantize(d)])
  // Local only. Compare unrounded values even if the public descriptors coincide.
  const stamp = JSON.stringify([scene, layer, generation, owner, width, height, spec.stage,
    actors.map(a => [a.id, a.role, a.digest, a.translation, a.rotation, a.scale, a.clip]), dimensions])
  return { stamp, runtime, spec, anchors, staged, aspect, cast }
}

/** One request or pending take. The owner also invalidates on transient changes such as switching away and back. */
export function createDirectionExchange(current: () => DirectionBinding | null) {
  let active: { binding: ReturnType<typeof snapshot>; ticket?: string; pending?: Direction } | null = null

  function invalidate() { active = null }

  function request() {
    invalidate()
    const binding = snapshot(current())
    const ticket = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
    active = { binding, ticket }
    const { anchors, aspect, cast, staged } = binding
    return { v: 1, ticket, anchors: [...anchors], aspect, cast, crossing: staged ? [8, 20] : null }
  }

  function bound() {
    if (!active) throw Error('Request a new take')
    const { binding } = active
    try {
      const live = snapshot(current())
      if (live.runtime !== binding.runtime || live.spec !== binding.spec || live.stamp !== binding.stamp)
        throw Error('World changed. Request a new take')
      return active
    } catch (error) {
      invalidate()
      throw error
    }
  }

  // The caller checks the staged path synchronously and throws on a collision.
  function accept(text: string, validatePath: (direction: Direction) => void) {
    if (typeof text !== 'string' || text.length > 8192 || new TextEncoder().encode(text).length > 8192)
      throw Error('Paste up to 8 KiB of JSON')
    const { binding, ticket } = bound()
    if (!ticket) throw Error('Ticket already used')
    const take = parseDirection(JSON.parse(text), binding.anchors, 'reply', ticket)
    validatePath(take)
    if (bound().ticket !== ticket) throw Error('Take expired. Request a new take')
    active = { binding, pending: take }
    return take
  }

  function check(take: Direction) {
    if (!take || bound().pending !== take) throw Error('Take expired. Request a new take')
  }

  return { request, accept, check, invalidate, get ticket() { return active?.ticket } }
}
