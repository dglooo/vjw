import { afterEach, expect, it, vi } from 'vitest'
import type { SceneDoc } from './doc'
import { dirty, docs, rev, setValue } from './edit'
import { createLibrary } from './library'
import { assetBytes, createSceneDb, worldKeys } from './worldAssets'
import { MAX } from './three/worldAsset'

const digest = 'a'.repeat(64)
const shot = { target: [0, 1, 0], yaw: 0, pitch: 10, radius: 5, fov: 48 }
const world = {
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
