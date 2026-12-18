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
