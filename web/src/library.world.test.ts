import { afterEach, expect, it, vi } from 'vitest'
import type { Shot, WorldSpec } from './world/spec'
import { parseScene, type SceneDoc } from './doc'
import { dirty, docs, rev, setValue } from './edit'
import { createLibrary } from './library'
import { assetBytes, createSceneDb, localModel, worldKeys } from './worldAssets'
import { MAX } from './three/worldAsset'

const digest = 'a'.repeat(64)
const shot: Shot = { target: [0, 1, 0], yaw: 0, pitch: 10, radius: 5, fov: 48 }
const world: WorldSpec = {
  v: 1, assets: [digest], trigger: 'phrase', shots: [shot, shot],
  instances: [{ id: 'lead', digest, translation: [0, 0, 0], rotation: [0, 0, 0], scale: 1, visible: true }],
  lights: { fill: { color: '#687688', intensity: 1 }, key: { color: '#ffb56d', intensity: 8, direction: [-4, 3, 1] } },
}
const flat = (id: string): SceneDoc => ({
  v: 1, id, name: id, star: false,
  layers: [{ gen: { ref: 'native/tunnel' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
})
const scene = (id: string) => ({
  ...flat(id), layers: [{ ...flat(id).layers[0], gen: { ref: 'native/world' }, world }],
})

afterEach(() => {
  vi.unstubAllGlobals()
  dirty.clear()
  docs.clear()
})

it('T5 keeps a shared digest until the last saved owner is deleted and defers uncertain cleanup', () => {
  const saved = [scene('a'), scene('b'), flat('old')]
  expect([...worldKeys(saved)]).toEqual([digest])
  saved.shift()
  expect([...worldKeys(saved)]).toEqual([digest])
  saved.shift()
  expect([...worldKeys(saved)]).toEqual([])
  const bad = structuredClone(scene('bad'))
  bad.layers[0].world.assets = []
  expect(() => worldKeys([bad])).toThrow()
})

it('T5 keeps the undo-only lease after releasing the draft and probes again after undo expires', async () => {
  const owners = new Set()
  const probes: number[] = []
  vi.stubGlobal('navigator', { locks: {
    async request(key: string, options: LockOptions, callback: (lock: unknown) => Promise<void>) {
      expect(key).toContain(digest)
      if (options.ifAvailable) {
        probes.push(owners.size)
        return callback(null) // Never grant a real prune in Vitest. Chrome checks the delete.
      }
      expect(options.mode).toBe('shared')
      owners.add(callback)
      await callback({})
      owners.delete(callback)
    },
  } })
  const db = createSceneDb()
  const draft = await db.lease(digest)
  const undo = await db.lease(digest)
  await draft()
  await undo()
  expect(probes).toEqual([1, 0])
})

it('T4 snapshots the chosen GLB and requires the exact digest for a relink', async () => {
  const file = new File(['abc'], 'model.glb')
  const key = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  const chosen = await localModel(file, key)
  expect(chosen.digest).toBe(key)
  expect(await chosen.blob.text()).toBe('abc')
  await expect(localModel(file, digest)).rejects.toThrow(/model.glb.*Relink the original GLB or use Replace/)
  await expect(assetBytes(key, chosen.blob, file.name)).rejects.toThrow(/model.glb.*Re-export/)
})

it('T5 rejects missing, oversized, tampered and digest-matched malformed assets', async () => {
  const large = new Blob([new ArrayBuffer(MAX + 1)])
  const read = vi.spyOn(large, 'arrayBuffer')
  await expect(assetBytes(digest, undefined)).rejects.toThrow(/Relink/)
  await expect(assetBytes(digest, large)).rejects.toThrow(/8 MiB/)
  expect(read).not.toHaveBeenCalled()
  await expect(assetBytes(digest, new Blob())).rejects.toThrow(/SHA-256/)
  await expect(assetBytes('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', new Blob())).rejects.toThrow(/GLB/)
})

it('T5 publishes a batch once on commit, preserves the saved revision and dirty edit on quota abort', async () => {
  let resolve!: () => void
  let reject!: (e: Error) => void
  const commit = vi.fn(() => new Promise<void>((ok, fail) => { resolve = ok; reject = fail }))
  const lib = createLibrary({ ...createSceneDb(), commit }, { getItem: () => '1', setItem() {} }, () => {})
  const changed = vi.fn()
  lib.onChange(changed)
  const save = lib.putMany([flat('a'), flat('b')])
  expect(lib.all()).toHaveLength(0)
  expect(changed).not.toHaveBeenCalled()
  resolve()
  await save
  expect(lib.all()).toHaveLength(2)
  const original = lib.get('a')!
  setValue(original, { layer: 0, node: 'layer' }, 'opacity', 0.5)
  const draft = docs.get('a')!
  const revision = rev()
  const retry = lib.putMany([draft, flat('c')])
  reject(new DOMException('Storage full', 'QuotaExceededError'))
  await expect(retry).rejects.toMatchObject({ name: 'QuotaExceededError' })
  expect(lib.get('a')).toBe(original)
  expect(lib.get('c')).toBeUndefined()
  expect(changed).toHaveBeenCalledTimes(1)
  expect(dirty.has('a')).toBe(true)
  expect(rev()).toBe(revision)
  expect(draft.layers[0].opacity).toBe(0.5)
})

it('T1 preserves one World alongside legacy Model and VS3 and rejects a mismatched or second World', () => {
  const d: SceneDoc = structuredClone(scene('stage'))
  Object.assign(d.layers[0].world!.instances[0], { translation: [1, 2, 3], scale: 2, visible: false })
  for (const ref of ['native/model', 'native/vs3-ink']) d.layers.push({ ...flat('flat').layers[0], gen: { ref } })
  expect(parseScene(JSON.parse(JSON.stringify(d)))).toStrictEqual(d)
  const [layer] = d.layers
  expect(() => parseScene({ ...d, layers: [layer, layer] })).toThrow(/at most one World/)
  expect(() => parseScene({ ...d, layers: [{ ...layer, world: undefined }] })).toThrow(/world/)
  expect(() => parseScene({ ...d, layers: [{ ...layer, gen: { ref: 'native/model' } }] })).toThrow(/native\/world/)
  layer.world!.instances.push({ ...layer.world!.instances[0] })
  expect(() => parseScene(d)).toThrow(/duplicate ID/)
})

it('T5 rejects oversized files before reads and incomplete Worlds before export', async () => {
  const existing = flat('legacy')
  const commit = vi.fn()
  const db = { ...createSceneDb(), all: async () => [existing], blob: async () => undefined, commit }
  const lib = createLibrary(db, { getItem: () => null, setItem() {} }, vi.fn())
  await lib.load()
  const file = new File([], 'large.json')
  Object.defineProperty(file, 'size', { value: 128 * 1024 ** 2 + 1 })
  const read = vi.spyOn(file, 'text')
  expect(await lib.importFile(file)).toMatch(/128 MiB.*Split/)
  expect(read).not.toHaveBeenCalled()
  expect(lib.all()).toEqual([existing])
  expect(commit).not.toHaveBeenCalled()
  await expect(lib.bundle(scene('x'))).rejects.toThrow(/Relink/)
  expect(() => lib.exportScene(scene('x'))).toThrow(/bundle/)
})

it('T3/T4/T5 imports shared Wolf bytes in one transaction and rejects tampering or a bad last row', async () => {
  const fsId = 'node:fs'
  const { readFileSync } = await import(/* @vite-ignore */ fsId)
  const bytes = new Uint8Array(readFileSync('public/models/Wolf.glb'))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  const key = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
  const a = structuredClone(scene('a'))
  a.layers[0].world.assets = [key]
  a.layers[0].world.instances[0].digest = key
  const b = structuredClone({ ...a, id: 'b' })
  b.layers[0].world.instances[0].finish = { kind: 'obsidian', roughness: .1, strength: 1.48 }
  b.layers[0].world.ground = { mode: 'wet', roughness: .23, strength: .87 }
  const saved = [a, b]
  const commit = vi.fn(async () => {})
  const db = { ...createSceneDb(), all: async () => saved, blob: async () => new Blob([bytes]), commit }
  const open = () => createLibrary(db, { getItem: () => '1', setItem() {} }, vi.fn(), undefined, undefined,
    async () => ({ refs: new Map([['native/world', { id: 'native/world', name: 'World', kind: 'generator', inputs: [], credit: '' }]]), sources: [], size: [1280, 720] }))
  const source = open(), target = open()
  await source.load()
  const file = await source.bundle()
  const x = JSON.parse(await file.text())
  expect(x.worldAssets).toHaveLength(1)
  const read = (data: object) => target.importFile(new File([JSON.stringify(data)], 'world.json'))
  expect(await read({ ...x, worldAssets: [] })).toMatch(/Relink/)
  expect(await read({ ...x, worldAssets: [[key, 'AAAA']] })).toMatch(/SHA-256/)
  expect(await read({ ...x, worldAssets: [...x.worldAssets, ...x.worldAssets] })).toMatch(/duplicate/)
  expect(await read({ ...x, scenes: [...saved, flat('unknown')] })).toMatch(/scenes\[2\].*unknown ref/)
  x.scenes[1].layers[0].world.instances[0].clip = 999
  expect(await read(x)).toMatch(/animation/)
  expect(commit).not.toHaveBeenCalled()
  expect(target.all()).toHaveLength(0)
  expect(await target.importFile(new File([file], 'world.json'))).toBeNull()
  expect(commit).toHaveBeenCalledTimes(1)
  expect(commit).toHaveBeenCalledWith(target.all(), new Map([[key, expect.any(Blob)]]))
  expect(target.all()).toMatchObject(saved)
  for (const doc of saved) {
    const reloaded = target.get(doc.id)!.layers[0].world
    expect(reloaded).toStrictEqual(doc.layers[0].world)
  }
})

it('T5 refuses an export above 128 MiB including base64 expansion before reading GLBs', async () => {
  const model = new Blob([new ArrayBuffer(MAX)])
  const read = vi.spyOn(model, 'arrayBuffer')
  const saved = Array.from({ length: 12 }, (_, i) => {
    const d = structuredClone(scene(String(i)))
    const key = i.toString(16).padStart(64, '0')
    d.layers[0].world.assets = [key]
    d.layers[0].world.instances[0].digest = key
    return d
  })
  const db = { ...createSceneDb(), all: async () => saved, blob: async () => model }
  const lib = createLibrary(db, { getItem: () => null, setItem() {} }, vi.fn())
  await lib.load()
  await expect(lib.bundle()).rejects.toThrow(/128 MiB.*Split/)
  expect(read).not.toHaveBeenCalled()
})
