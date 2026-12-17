import type { SceneId } from '../doc'
import type { Native, NativeDef } from '../gl/scene'
import type { gpuOwner } from '../restore'
import { MODEL_SPIKE } from '../scenes/model'
import type { createWorld } from '../scenes/world'
import { assetBytes, type WorldAssets } from '../worldAssets'
import { readModel, retain } from './session'
import type { WorldInstance, WorldSpec } from './spec'

export interface Owner {
  id: SceneId
  gpu: ReturnType<typeof gpuOwner>
  spec: WorldSpec
  notify(): void
}

const modules = () => Promise.all([import('../scenes/world'), import('../three/world')])

function install(gl: WebGL2RenderingContext, { id, gpu, spec, notify }: Owner) {
  let release = retain(spec.assets)
  let runtime: ReturnType<typeof createWorld> | undefined
  let disposed = false, pending = true, generation = 0
  const issues = new Map<string, string>()
  const stopped = () => disposed || gpu.signal.aborted
  const cancel = () => {
    generation++
    if (!gpu.ended()) gpu.run(id, () => runtime?.cancel())
  }
  function dispose() {
    if (disposed) return
    disposed = true
    gpu.signal.removeEventListener('abort', dispose)
    release()
    runtime?.dispose(gpu.signal.aborted)
  }
  gpu.signal.addEventListener('abort', dispose, { once: true })

  async function restore() {
    const token = ++generation
    const stale = () => token !== generation || stopped()
    pending = true
    issues.clear()
    try {
      if (!runtime) {
        const [{ createWorld }, { worldStage }] = await modules()
        if (stale()) return
        runtime = gpu.run(id, () => createWorld(worldStage(gl, MODEL_SPIKE, spec.stage), spec,
          work => { if (!gpu.ended()) gpu.run(id, work) }))
      }
      // One decode at a time. A missing actor must never block a healthy one.
      for (const item of spec.instances) {
        if (runtime.clips(item.id)) continue
        try {
          const bytes = await readModel(item.digest)
          if (stale()) return
          await gpu.run(id, () => runtime!.load(item, bytes, item.id, true))
        } catch (error) {
          if (!stale()) issues.set(item.id, String(error))
        }
        if (stale()) return
      }
    } catch (error) {
      if (!stale()) issues.set('', String(error))
    } finally {
      if (!stale()) {
        pending = false
        notify()
      }
    }
  }
  void restore()

  function edit(next: WorldSpec, supplied?: WorldAssets) {
    const changed = spec.instances.length !== next.instances.length || spec.instances.some(a =>
      !next.instances.some(b => a.id === b.id && a.digest === b.digest))
    runtime?.edit(next, true)
    spec = next
    // One relink also restores a missing duplicate that shares the same GLB.
    if (changed || next.instances.some(i => issues.has(i.id) && supplied?.has(i.digest))) {
      cancel()
      const old = release
      release = retain(next.assets)
      old()
      void restore()
    }
  }

  async function load(item: WorldInstance, blob: Blob | undefined, name?: string) {
    if (!runtime || pending || stopped()) throw Error('Wait for the World to finish loading.')
    cancel()
    const token = generation
    const data = blob ? await assetBytes(item.digest, blob, name) : await readModel(item.digest)
    if (token !== generation || stopped()) return
    if (await gpu.run(id, () => runtime!.load(item, data, name)) && !stopped()) {
      issues.delete(item.id)
      return runtime.spec
    }
  }
  const draw: Native['draw'] = (...args) => runtime?.draw(...args)
  return {
    dispose, hidden: () => !runtime, draw,
    world: { edit, load, cancel, issues, get pending() { return pending }, get runtime() { return runtime } },
  }
}

export type WorldControl = ReturnType<typeof install>['world']
export const world: NativeDef = {
  id: 'native/world', name: 'World', kind: 'generator', inputs: [], category: 'geometry',
  credit: 'Night Shift · Wolf by Quaternius (CC0) · three.js (MIT)', alpha: 'straight',
  warm: async () => { await modules() },
  create(gl, _size, owner) {
    if (!owner) throw Error('Expected a World layer')
    return install(gl, owner)
  },
}
