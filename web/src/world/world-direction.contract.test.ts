import { describe, expect, it, vi } from 'vitest'
import { parseScene, type SceneDoc } from '../doc'
import { createLibrary } from '../library'
import { emptyWorld, parseWorld, type WorldInstance } from './spec'

const digest = '1'.repeat(64)
const lead: WorldInstance = {
  id: 'lead', digest, translation: [0, 0, 0], rotation: [0, 0, 0], scale: 1, visible: true,
}
const chrome = { kind: 'chrome', roughness: 0.04, strength: 0 } as const
const wet = { mode: 'wet', roughness: 0, strength: 0 } as const
const legacy = () => ({
  ...emptyWorld(), stage: 'night-shift' as const, assets: [digest],
  instances: [{ ...lead, role: 'lead' as const }, { ...lead, id: 'runner', role: 'runner' as const }],
})
const scene = (world: SceneDoc['layers'][number]['world']): SceneDoc => ({
  v: 1, id: 'world-test', name: 'World test', star: false,
  layers: [{ gen: { ref: 'native/world' }, world, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
})

describe('T3 World direction storage contract', () => {
  it('preserves v1 documents with absent extensions and legacy tolerance outside them', () => {
    const old = legacy()
    const parsed = parseWorld({ ...old, extra: true, instances: [{ ...old.instances[0], extra: true }, old.instances[1]] })
    expect(parsed).toStrictEqual(old)
    expect(parsed).not.toHaveProperty('ground')
    expect(parsed.instances[0]).not.toHaveProperty('finish')
    expect(parseScene(JSON.parse(JSON.stringify(scene(old))))).toStrictEqual(scene(old))
  })

  it('round-trips the supported finishes and floor modes at their numeric boundaries', () => {
    for (const kind of ['chrome', 'copper', 'obsidian'] as const) {
      for (const mode of ['wet', 'reduced'] as const) {
        const world = { ...legacy(), ground: { ...wet, mode } }
        const [lead, runner] = world.instances
        const doc = scene({
          ...world,
          instances: [
            { ...lead, finish: { ...chrome, kind } },
            { ...runner, finish: { kind, roughness: 1, strength: 2 } },
          ],
        })
        expect(parseScene(JSON.parse(JSON.stringify(doc)))).toStrictEqual(doc)
        const bright = { ...world, ground: { mode, roughness: 1, strength: 1 } }
        expect(parseWorld(bright)).toStrictEqual(bright)
      }
    }
  })

  it('reconstructs independent finish copies even for shared input, and a fresh ground', () => {
    const world = legacy()
    const finish = { ...chrome }
    const ground = { ...wet }
    const input = { ...world, ground, instances: world.instances.map(item => ({ ...item, finish })) }
    const [a, b] = parseWorld(input).instances
    a.finish!.strength = 1
    expect(b.finish).toStrictEqual(chrome)
    expect(finish).toStrictEqual(chrome)
    const parsed = parseWorld(input)
    parsed.ground!.strength = 1
    expect(ground).toStrictEqual(wet)
  })

  it.each<[string, unknown, string]>([
    ['finish', null, ''],
    ['finish', [], ''],
    ['finish', { ...chrome, extra: 0 }, '.extra'],
    ['finish', { roughness: 0.4, strength: 1 }, '.kind'],
    ['finish', { kind: 'chrome', strength: 1 }, '.roughness'],
    ['finish', { kind: 'chrome', roughness: 0.4 }, '.strength'],
    ['finish', { ...chrome, kind: 'original' }, '.kind'],
    ['finish', { ...chrome, roughness: '0.4' }, '.roughness'],
    ['finish', { ...chrome, roughness: 0.039 }, '.roughness'],
    ['finish', { ...chrome, roughness: 1.001 }, '.roughness'],
    ['finish', { ...chrome, strength: true }, '.strength'],
    ['finish', { ...chrome, strength: -0.001 }, '.strength'],
    ['finish', { ...chrome, strength: 2.001 }, '.strength'],
    ['finish', { ...chrome, strength: NaN }, '.strength'],
    ['ground', false, ''],
    ['ground', { ...wet, extra: 0 }, '.extra'],
    ['ground', { roughness: 0.4, strength: 1 }, '.mode'],
    ['ground', { mode: 'wet', strength: 1 }, '.roughness'],
    ['ground', { mode: 'wet', roughness: 0.4 }, '.strength'],
    ['ground', { ...wet, mode: 'off' }, '.mode'],
    ['ground', { ...wet, roughness: Infinity }, '.roughness'],
    ['ground', { ...wet, roughness: -0.001 }, '.roughness'],
    ['ground', { ...wet, roughness: 1.001 }, '.roughness'],
    ['ground', { ...wet, strength: null }, '.strength'],
    ['ground', { ...wet, strength: -0.001 }, '.strength'],
    ['ground', { ...wet, strength: 1.001 }, '.strength'],
  ])('rejects malformed %s %j at its field path', (field, value, suffix) => {
    const world = legacy()
    const input = field === 'ground'
      ? { ...world, ground: value }
      : { ...world, instances: [{ ...world.instances[0], finish: value }, world.instances[1]] }
    const path = field === 'ground' ? 'world.ground' : 'world.instances[0].finish'
    expect(() => parseWorld(input)).toThrow(`${path}${suffix}:`)
  })

  it('refuses the whole portable import before validation or writes to the current library', async () => {
    const saved = scene(legacy())
    const put = vi.fn()
    const commit = vi.fn()
    const known = vi.fn()
    const lib = createLibrary(
      { all: async () => [saved], put, commit, del: vi.fn() },
      { getItem: () => null, setItem: vi.fn() },
      vi.fn(), undefined, undefined, known,
    )
    await lib.load()
    const before = lib.get(saved.id)
    const onChange = vi.fn()
    lib.onChange(onChange)

    const good = { ...saved, name: 'Would overwrite' }
    const bad = { ...scene({ ...legacy(), ground: wet }), id: 'bad' }
    const malformed = { ...bad, layers: [{ ...bad.layers[0], world: { ...bad.layers[0].world, ground: { ...wet, extra: true } } }] }
    const file = new File([JSON.stringify({ v: 1, scenes: [good, malformed], worldAssets: [[digest, 'bad bytes']] })], 'world.json')

    expect(await lib.importFile(file)).toContain('scenes[1] "World test": layers[0].world.ground.extra:')
    expect(known).not.toHaveBeenCalled()
    expect(put).not.toHaveBeenCalled()
    expect(commit).not.toHaveBeenCalled()
    expect(onChange).not.toHaveBeenCalled()
    expect(lib.get(saved.id)).toBe(before)
    expect(lib.get(saved.id)?.name).toBe(saved.name)
    expect(lib.get(bad.id)).toBeUndefined()
  })
})

it('T3 counts shared maps, skin, environment and DFG against device and guard limits', async () => {
  const T = await import('three')
  const { checkMaterial } = await import('../three/finish')
  const map = new T.Texture()
  const mat = new T.MeshStandardMaterial({ map, roughnessMap: map, envMap: new T.CubeTexture() })
  expect(() => checkMaterial(mat, true, 5)).not.toThrow()
  expect(() => checkMaterial(mat, true, 4)).toThrow(/texture maps/)
  expect(() => checkMaterial(mat, false, 4)).not.toThrow()
  for (let i = 0; i < 12; i++) mat['slot' + i] = map
  expect(() => checkMaterial(mat, false, 32)).not.toThrow()
  expect(() => checkMaterial(mat, true, 32)).toThrow(/texture maps/)
})

it('T1/T7 isolates shared material arrays, reuses clones, rolls back and retires the last environment', async () => {
  const T = await import('three')
  const { finishStage } = await import('../three/finish')
  const renderer = {
    getContext: () => ({ isContextLost: () => false }),
    xr: { enabled: false }, getRenderTarget: () => null, getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0, setRenderTarget: vi.fn(), shadowMap: { autoUpdate: true },
    getViewport: vi.fn(), getScissor: vi.fn(), getScissorTest: vi.fn(), getClearColor: vi.fn(),
    getClearAlpha: vi.fn(), setClearColor: vi.fn(), setViewport: vi.fn(), setScissor: vi.fn(), setScissorTest: vi.fn(),
  }
  const env = { texture: new T.CubeTexture(), dispose: vi.fn() }
  const generate = vi.spyOn(T.PMREMGenerator.prototype, 'fromScene').mockReturnValue(env)
  try {
    const stage = finishStage(renderer, 16)
    const map = new T.Texture()
    const source = new T.MeshStandardMaterial({ map, metalnessMap: map, roughnessMap: map, normalMap: map, opacity: .5 })
    const array = [source, source]
    const a = new T.Mesh(new T.BoxGeometry(), array)
    const b = new T.Mesh(a.geometry, source)
    const actors = new Map([['lead', { root: a, model: a }], ['runner', { root: b, model: b }]])
    const spec = legacy()
    const draw = (render = () => ({} as WebGLTexture)) => stage.draw({ actors, installing: false, spec }, render)
    spec.instances[0].finish = chrome
    spec.instances[1].finish = { ...chrome, kind: 'copper' }
    draw()
    const clone = a.material[0]
    expect(a.material[1]).toBe(clone)
    expect(clone).not.toBe(source)
    expect(b.material).not.toBe(clone)
    expect(clone.metalnessMap).toBeNull()
    for (const key of ['map', 'roughnessMap', 'normalMap']) expect(clone[key]).toBe(map)
    expect(clone.opacity).toBe(.5)
    expect(clone.envMap).toBe(env.texture)
    const disposed = vi.spyOn(clone, 'dispose')
    spec.instances[0].finish = { ...chrome, strength: 1.2 }
    delete spec.instances[1].finish
    const second = b.material
    expect(() => draw(() => {
      expect(a.material[0].envMapIntensity).toBe(1.2)
      expect(b.material).toBe(source)
      throw Error('injected')
    })).toThrow('injected')
    expect(b.material).toBe(second)
    expect(clone.envMapIntensity).toBe(0)
    draw()
    expect(a.material[0]).toBe(clone)
    expect(clone.envMapIntensity).toBe(1.2)
    expect(b.material).toBe(source)
    expect(generate).toHaveBeenCalledOnce()
    expect(env.dispose).not.toHaveBeenCalled()
    delete spec.instances[0].finish
    draw()
    stage.dispose(false)
    expect(a.material).toBe(array)
    expect(source.metalnessMap).toBe(map)
    expect(disposed).toHaveBeenCalledOnce()
    expect(env.dispose).toHaveBeenCalledOnce()
  } finally {
    generate.mockRestore()
  }
})

it('T2 mirrors an offset eye and lens and clips geometry below the actual plane', async () => {
  const T = await import('three')
  const { reflect } = await import('../three/mirror')
  const camera = new T.PerspectiveCamera(51, 16 / 9, .1, 120)
  const eye = new T.PerspectiveCamera()
  const matrix = new T.Matrix4()
  camera.position.set(2, 3, 6)
  camera.lookAt(0, 1, 0)
  const original = camera.projectionMatrix.clone()
  expect(reflect(camera, eye, matrix, 1)).toBe(true)
  expect(eye.position.toArray()).toEqual([2, -1, 6])
  expect(eye.up.y).toBe(-1)
  expect([eye.fov, eye.aspect]).toEqual([51, 16 / 9])
  expect(camera.projectionMatrix.equals(original)).toBe(true)
  const project = (y: number) => new T.Vector3(0, y, 0).applyMatrix4(matrix)
  expect(project(1).toArray().every(Number.isFinite)).toBe(true)
  expect(project(1).z).toBeCloseTo(-1)
  expect(project(.98).z).toBeLessThan(-1)
  expect(project(1.02).z).toBeGreaterThan(-1)
  expect(project(1).x).toBeCloseTo(0)
  expect(project(1).y).toBeCloseTo(0)
})

it('T2 rejects behind-plane, singular and non-finite projections', async () => {
  const T = await import('three')
  const { reflect } = await import('../three/mirror')
  const camera = new T.PerspectiveCamera()
  const eye = new T.PerspectiveCamera()
  const matrix = new T.Matrix4()
  for (const y of [-.7, 0, .00001, NaN]) {
    camera.position.y = y
    expect(reflect(camera, eye, matrix)).toBe(false)
  }
  camera.position.y = 1
  camera.projectionMatrixInverse.multiplyScalar(0)
  expect(reflect(camera, eye, matrix)).toBe(false)
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[0] = Infinity
  expect(reflect(camera, eye, matrix)).toBe(false)
})
