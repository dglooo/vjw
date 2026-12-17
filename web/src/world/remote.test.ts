import { expect, test, vi } from 'vitest'
import { answerAsk, hasWorld } from '../shaderfile'

const flat = { id: 'flat', name: 'Shader', layers: [{ gen: { ref: 'toy/image', code: 'shader' } }] }
const metadata = { id: 'world', name: 'World', star: false }

test.each([32, 8 * 1024 * 1024])('T12 keeps %i bytes out of replies and leaves World documents unchanged', async (size) => {
  const asset = vi.fn(() => 'sentinel'.padEnd(size, 'W'))
  const world = { ...metadata, layers: [flat.layers[0], { gen: { ref: 'native/world' } }], get asset() { return asset() } }
  let draft: unknown = flat
  const mutate = vi.fn(async () => ({ ok: true }))
  const parked = vi.fn(async () => [])
  const editor: Parameters<typeof answerAsk>[1] = {
    worldAt: (id) => hasWorld(id === undefined ? draft : id === world.id ? world : flat),
    get: () => ({ ok: true, scene: draft }),
    contract: mutate, check: mutate, state: () => ({}), push: mutate, export: () => ({}),
    stats: () => ({ fps: 0, gpuMs: null, jsMs: 0, scale: 1, late: 0, limited: 0, points: 0, losses: 0 }),
    still: mutate, put: mutate, open: mutate, save: mutate, versionSave: mutate, versions: mutate,
    version: async () => world,
    list: async () => ({ ok: true, scenes: [metadata] }),
    parked, paused: () => false, rev: () => 7, busy: () => false,
  }
  const ask = (what: string, args = {}) => answerAsk({ id: 1, what, base: 7, ...args }, editor)
  const refusals = async (requests: [string, object?][]) => {
    for (const [what, args] of requests) {
      expect(await ask(what, args)).toEqual({ ok: false, error: 'World scenes are unsupported on this channel', id: 1 })
    }
  }

  await refusals([['scene.open', { sceneId: world.id }], ['scene.put', { scene: world }],
    ['scene.check', { scene: world }], ['version.restore', { n: 1 }]])
  expect(await ask('scene.get')).toEqual({ ok: true, scene: flat, id: 1 })
  draft = world
  await refusals([['scene.get'], ['scene.open', { sceneId: flat.id }], ['scene.put', { scene: flat }],
    ['scene.save'], ['version.save'], ['version.restore', { n: 1 }], ['push', { code: 'shader' }]])
  expect(await ask('scene.list')).toEqual({ ok: true, scenes: [metadata], id: 1 })
  expect(draft).toBe(world)
  expect(asset).not.toHaveBeenCalled()
  expect(mutate).not.toHaveBeenCalled()
  expect(parked).not.toHaveBeenCalled()
})
