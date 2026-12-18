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

export interface WorldSpec {
  v: 1
  stage?: 'night-shift'
  assets: string[]
  instances: WorldInstance[]
  shots: [Shot, Shot]
  trigger: 'manual' | 'phrase'
  lights: {
    fill: { color: string; intensity: number }
    key: { color: string; intensity: number; direction: Vec3 }
  }
  ground?: WorldGround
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

function ground(x: unknown, at: string): WorldGround {
  const { mode, roughness, strength } = exactObj(x, at, ['mode', 'roughness', 'strength'])
  if (mode !== 'wet' && mode !== 'reduced') fail(`${at}.mode`, 'expected wet or reduced')
  return {
    mode,
    roughness: num(roughness, `${at}.roughness`, 0, 1),
    strength: num(strength, `${at}.strength`, 0, 1),
  }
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
    ...(o.ground === undefined ? {} : { ground: ground(o.ground, `${at}.ground`) }),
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
