export type Vec3 = [number, number, number]

export interface Shot {
  target: Vec3
  yaw: number
  pitch: number
  radius: number
  fov: number
}

export interface WorldFinish {
  kind: 'chrome' | 'copper' | 'obsidian'
  roughness: number
  strength: number
}

export interface WorldGround {
  mode: 'wet' | 'reduced'
  roughness: number
  strength: number
}

export interface WorldInstance {
  id: string
  digest: string
  translation: Vec3
  rotation: Vec3
  scale: number
  visible: boolean
  clip?: number
  role?: 'lead' | 'runner'
  finish?: WorldFinish
}

export type Anchor = 'lead' | 'runner' | 'pair' | 'eye'
export interface DirectionKey {
  beat: number
  anchor: Anchor
  yaw: number
  lift: number
  distance: number
  fov: number
}

export interface Direction {
  cue: 'manual' | 'phrase8'
  keys: DirectionKey[]
}

export interface WorldPlace {
  kind: 'city' | 'mountain' | 'planet'
  seed: number
}

export interface WorldSpec {
  v: 1
  stage?: 'night-shift'
  place?: WorldPlace
  assets: string[]
  instances: WorldInstance[]
  shots: [Shot, Shot]
  trigger: 'manual' | 'phrase'
  lights: {
    fill: { color: string; intensity: number }
    key: { color: string; intensity: number; direction: Vec3 }
  }
  ground?: WorldGround
  direction?: Direction
}

const MAX_INSTANCES = 2
const POSITION_MAX = 10_000
const DIGEST = /^[a-f0-9]{64}$/
const ID = /^[A-Za-z0-9_-]{1,64}$/
const COLOR = /^#[0-9a-f]{6}$/i

function fail(at: string, reason: string): never {
  throw Object.assign(new Error(`${at}: ${reason}`), { at })
}

function obj(x: unknown, at: string): Record<string, unknown> {
  if (x === null || typeof x !== 'object' || Array.isArray(x)) fail(at, 'expected an object')
  return x as Record<string, unknown>
}

function exactObj(x: unknown, at: string, keys: readonly string[]): Record<string, unknown> {
  const o = obj(x, at)
  for (const key of Reflect.ownKeys(o)) {
    if (typeof key !== 'string' || !keys.includes(key)) fail(`${at}.${String(key)}`, 'unknown field')
  }
  for (const key of keys) {
    if (!Object.hasOwn(o, key)) fail(`${at}.${key}`, 'required field')
  }
  return o
}

function num(x: unknown, at: string, min: number, max: number): number {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < min || x > max) fail(at, `expected ${min} through ${max}`)
  return x
}

function str(x: unknown, at: string, pattern: RegExp, expected: string): string {
  if (typeof x !== 'string' || !pattern.test(x)) fail(at, `expected ${expected}`)
  return x
}

function vec(x: unknown, at: string, max: number): Vec3 {
  if (!Array.isArray(x) || x.length !== 3) fail(at, 'expected an XYZ array')
  return [num(x[0], `${at}[0]`, -max, max), num(x[1], `${at}[1]`, -max, max), num(x[2], `${at}[2]`, -max, max)]
}

function shot(x: unknown, at: string): Shot {
  const o = obj(x, at)
  return {
    target: vec(o.target, `${at}.target`, POSITION_MAX),
    yaw: num(o.yaw, `${at}.yaw`, -180, 180),
    pitch: num(o.pitch, `${at}.pitch`, -89, 89),
    radius: num(o.radius, `${at}.radius`, 0.01, 1e7),
    fov: num(o.fov, `${at}.fov`, 10, 100),
  }
}

function light(x: unknown, at: string): WorldSpec['lights']['fill'] {
  const o = obj(x, at)
  return {
    color: str(o.color, `${at}.color`, COLOR, 'a #RRGGBB colour'),
    intensity: num(o.intensity, `${at}.intensity`, 0, 100),
  }
}

function finish(x: unknown, at: string): WorldFinish {
  const { kind, roughness, strength } = exactObj(x, at, ['kind', 'roughness', 'strength'])
  if (kind !== 'chrome' && kind !== 'copper' && kind !== 'obsidian') fail(`${at}.kind`, 'expected chrome, copper or obsidian')
  return {
    kind,
    roughness: num(roughness, `${at}.roughness`, 0.04, 1),
    strength: num(strength, `${at}.strength`, 0, 2),
  }
}

function place(x: unknown, at: string): WorldPlace {
  const { kind, seed } = exactObj(x, at, ['kind', 'seed'])
  if (kind !== 'city' && kind !== 'mountain' && kind !== 'planet') fail(`${at}.kind`, 'expected city, mountain or planet')
  if (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    fail(`${at}.seed`, 'expected an unsigned 32-bit integer')
  }
  return { kind, seed }
}

function ground(x: unknown, at: string): WorldGround {
  const { mode, roughness, strength } = exactObj(x, at, ['mode', 'roughness', 'strength'])
  if (mode !== 'wet' && mode !== 'reduced') fail(`${at}.mode`, 'expected wet or reduced')
  return {
    mode,
    roughness: num(roughness, `${at}.roughness`, 0, 1),
    strength: num(strength, `${at}.strength`, 0, 1),
  }
}

// The portrait mark is calibrated only for public/models/Wolf.glb.
const WOLF = '16ac96339d06f7def9af20d5d9b27622d61e53580dab43970c9edb1bffbe8f84'

export function directionCast({ stage, instances }: Pick<WorldSpec, 'stage' | 'instances'>) {
  const actors = instances.filter(item => item.visible)
  const night = stage === 'night-shift'
  if (night && (actors[1]?.role === 'lead' || actors[0]?.role === 'runner')) actors.reverse()
  const [lead, runner] = actors
  const anchors: Anchor[] = []
  if (lead) anchors.push('lead')
  if (runner) anchors.push('runner', 'pair')
  if (night && lead?.role === 'lead' && lead.digest === WOLF) anchors.push('eye')
  const staged = night && lead?.role === 'lead' && runner?.role === 'runner'
  return { actors, anchors, staged }
}

export function parseDirection(x: unknown, anchors: readonly Anchor[], at = 'direction', ticket?: string): Direction {
  const fields = ticket === undefined ? ['cue', 'keys'] : ['v', 'ticket', 'cue', 'keys']
  const row = exactObj(x, at, fields)
  if (ticket !== undefined) {
    if (row.v !== 1) fail(at + '.v', 'unsupported reply version')
    if (row.ticket !== ticket) fail(at + '.ticket', 'wrong or expired request')
  }
  const { cue, keys } = row
  if (cue !== 'manual' && cue !== 'phrase8') fail(at + '.cue', 'expected manual or phrase8')
  if (!Array.isArray(keys) || keys.length < 4 || keys.length > 10) fail(at + '.keys', 'expected 4 through 10 keys')
  let previous = -1
  const parsed = Array.from(keys, (key, i): DirectionKey => {
    const path = `${at}.keys[${i}]`
    const k = exactObj(key, path, ['beat', 'anchor', 'yaw', 'lift', 'distance', 'fov'])
    const beat = num(k.beat, path + '.beat', 0, 32)
    if (!Number.isInteger(beat) || beat <= previous || (!i && beat !== 0) || (i === keys.length - 1 && beat !== 32))
      fail(path + '.beat', 'expected increasing whole beats from 0 to 32')
    previous = beat
    const anchor = anchors.find(a => a === k.anchor)
    if (!anchor) fail(path + '.anchor', 'unavailable camera anchor')
    return {
      beat, anchor,
      yaw: num(k.yaw, path + '.yaw', -60, 60),
      lift: num(k.lift, path + '.lift', -.5, 1),
      distance: num(k.distance, path + '.distance', .6, 12),
      fov: num(k.fov, path + '.fov', 25, 65),
    }
  })
  return { cue, keys: parsed }
}

/** Only an existing take can be retired by a cast edit. Imports still pass strict parseWorld. */
export function parseWorldEdit(previous: WorldSpec, next: WorldSpec) {
  if (previous.direction && JSON.stringify(previous.direction) === JSON.stringify(next.direction)) {
    const before = directionCast(previous)
    const after = directionCast(next)
    const removed = previous.direction.keys.some(({ anchor }) =>
      !after.anchors.includes(anchor) ||
      (anchor !== 'runner' && before.actors[0]?.id !== after.actors[0]?.id) ||
      ((anchor === 'pair' || anchor === 'runner') && before.actors[1]?.id !== after.actors[1]?.id))
    if (removed) return parseWorld({ ...next, direction: undefined })
  }
  return parseWorld(next)
}

/** Validate persisted World data before any runtime or library mutation. */
export function parseWorld(x: unknown, at = 'world'): WorldSpec {
  const o = obj(x, at)
  if (o.v !== 1) fail(`${at}.v`, 'unsupported World version')
  const stage = o.stage
  if (stage !== undefined && stage !== 'night-shift') fail(`${at}.stage`, 'unknown World stage')
  if (!Array.isArray(o.assets) || o.assets.length > MAX_INSTANCES) fail(`${at}.assets`, 'expected up to two digests')
  const assets = Array.from(o.assets, (x, i) => str(x, `${at}.assets[${i}]`, DIGEST, 'a lowercase SHA-256 digest'))
  const digests = new Set(assets)
  if (digests.size !== assets.length) fail(`${at}.assets`, 'duplicate digest')
  if (!Array.isArray(o.instances) || o.instances.length > MAX_INSTANCES) fail(`${at}.instances`, 'expected up to two instances')
  const ids = new Set<string>()
  const roles = new Set<NonNullable<WorldInstance['role']>>()
  const instances = Array.from(o.instances, (x, i): WorldInstance => {
    const path = `${at}.instances[${i}]`
    const o = obj(x, path)
    const id = str(o.id, `${path}.id`, ID, 'a stable alphanumeric ID with optional underscores and hyphens')
    if (ids.has(id)) fail(`${path}.id`, 'duplicate ID')
    ids.add(id)
    if (typeof o.digest !== 'string' || !digests.has(o.digest)) fail(`${path}.digest`, 'digest missing from assets')
    if (typeof o.visible !== 'boolean') fail(`${path}.visible`, 'expected a boolean')
    const instance: WorldInstance = {
      id, digest: o.digest, visible: o.visible,
      translation: vec(o.translation, `${path}.translation`, POSITION_MAX),
      rotation: vec(o.rotation, `${path}.rotation`, 360),
      scale: num(o.scale, `${path}.scale`, 0.01, 100),
    }
    if (o.clip !== undefined) {
      if (typeof o.clip !== 'number' || !Number.isSafeInteger(o.clip) || o.clip < 0) fail(`${path}.clip`, 'expected a non-negative clip index')
      instance.clip = o.clip
    }
    if (o.role !== undefined) {
      if (stage !== 'night-shift') fail(`${path}.role`, 'expected the Night Shift stage')
      if (o.role !== 'lead' && o.role !== 'runner') fail(`${path}.role`, 'unknown Night Shift role')
      if (roles.has(o.role)) fail(`${path}.role`, 'duplicate Night Shift role')
      roles.add(o.role)
      instance.role = o.role
    }
    if (o.finish !== undefined) instance.finish = finish(o.finish, `${path}.finish`)
    return instance
  })
  if (!Array.isArray(o.shots) || o.shots.length !== 2) fail(`${at}.shots`, 'expected shot A and shot B')
  if (o.trigger !== 'manual' && o.trigger !== 'phrase') fail(`${at}.trigger`, 'expected manual or phrase')
  const lights = obj(o.lights, `${at}.lights`)
  const key = obj(lights.key, `${at}.lights.key`)
  const direction = vec(key.direction, `${at}.lights.key.direction`, POSITION_MAX)
  if (Math.hypot(...direction) < 1e-6) fail(`${at}.lights.key.direction`, 'expected a non-zero direction')
  return {
    v: 1, ...(stage === undefined ? {} : { stage }), assets, instances, trigger: o.trigger,
    shots: [shot(o.shots[0], `${at}.shots[0]`), shot(o.shots[1], `${at}.shots[1]`)],
    lights: {
      fill: light(lights.fill, `${at}.lights.fill`),
      key: { ...light(key, `${at}.lights.key`), direction },
    },
    ...(o.direction === undefined ? {} : {
      direction: parseDirection(o.direction, directionCast({ stage, instances }).anchors, at + '.direction'),
    }),
    ...(o.ground === undefined ? {} : { ground: ground(o.ground, `${at}.ground`) }),
    ...(o.place === undefined ? {} : { place: place(o.place, `${at}.place`) }),
  }
}

/** Share the GLB, never the stage choreography. Offset the copy towards the origin. */
export function duplicateInstance(item: WorldInstance): WorldInstance {
  const copy = structuredClone(item)
  delete copy.role
  copy.id = crypto.randomUUID()
  copy.visible = true
  copy.translation[0] += copy.translation[0] > 0 ? -2 : 2
  return copy
}

export function emptyWorld(): WorldSpec {
  const shot: Shot = { target: [0, 1, 0], yaw: 0, pitch: 10, radius: 6, fov: 45 }
  return {
    v: 1, instances: [], assets: [], trigger: 'manual',
    shots: [shot, { ...structuredClone(shot), yaw: 65 }],
    lights: {
      fill: { color: '#91cdff', intensity: .9 },
      key: { color: '#ffb56d', intensity: 8.5, direction: [-4, 3, 1.22] },
    },
  }
}
