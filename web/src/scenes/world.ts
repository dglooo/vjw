// Loaded lazily with Three. Each live layer (including outgoing scenes) owns one runtime.
import * as T from 'three'
import type { FrameInput } from '../frame'
import type { Native } from '../gl/scene'
import { ground, worldBounds, type worldStage } from '../three/world'
import { parse, releaseTrees, type AssetCost } from '../three/worldAsset'
import { parseWorld, type Shot, type WorldInstance, type WorldSpec } from '../world/spec'
import { createTravel, fitShot } from '../world/travel'
import { modelComposite } from './model'

type Stage = ReturnType<typeof worldStage>
type Rig = Awaited<ReturnType<typeof parse>>

function actor(rig: Rig) {
  const base = ground(rig.scene)
  const mixer = new T.AnimationMixer(rig.scene)
  let clip: number | undefined
  function check(instance: WorldInstance) {
    if (instance.clip !== undefined && !rig.animations[instance.clip]) {
      throw Error('Unknown animation. Select a clip from this model.')
    }
  }
  function apply(instance: WorldInstance) {
    base.apply(instance)
    if (clip === instance.clip) return
    mixer.stopAllAction()
    clip = instance.clip
    if (clip !== undefined) mixer.clipAction(rig.animations[clip]).play()
  }
  function dispose() {
    mixer.stopAllAction()
    mixer.uncacheRoot(rig.scene)
    releaseTrees([base.model, ...rig.scenes])
  }
  return { ...base, mixer, apply, check, dispose, cost: rig.cost as AssetCost }
}

type Actor = ReturnType<typeof actor>
type Request = {
  instance: WorldInstance
  name: string
  ready?: { actor: Actor; resolve(ok: boolean): void; reject(error: Error): void }
}

function withInstance(spec: WorldSpec, instance: WorldInstance) {
  const instances = [...spec.instances]
  const i = instances.findIndex(item => item.id === instance.id)
  if (i < 0) instances.push(instance)
  else instances[i] = instance
  const assets = [...new Set(instances.map(item => item.digest))]
  return parseWorld({ ...spec, instances, assets })
}

function failure(name: string, cause: unknown) {
  return Error(`${name}: ${String(cause)}. Check the model or choose another GLB.`, { cause })
}

export function createWorld(stage: Stage, initial: WorldSpec) {
  let spec = parseWorld(initial)
  const actors = new Map<string, Actor>()
  const travel = createTravel()
  const present = modelComposite()
  let manual = false
  let disposed = false
  // Request identity is the generation token, even when two loads target the same ID.
  let pending: Request | undefined

  function release(a: Actor) {
    stage.guard('world-actor', a.dispose)
  }
  function cancel() {
    const ready = pending?.ready
    pending = undefined
    if (ready) {
      release(ready.actor)
      ready.resolve(false)
    }
  }

  // Scalar edits and reorders retain the mixer and any load still targeting this instance.
  function edit(next: WorldSpec) {
    const clean = parseWorld(next)
    if (disposed || clean.stage !== spec.stage) throw Error('Recreate the World stage.')
    for (const item of clean.instances) {
      if (!spec.instances.some(old => old.id === item.id && old.digest === item.digest)) {
        throw Error('Use load to add or replace a model.')
      }
      actors.get(item.id)?.check(item)
    }
    for (const { id } of spec.instances) {
      if (clean.instances.some(item => item.id === id)) continue
      if (pending?.instance.id === id) cancel()
      const old = actors.get(id)
      if (old) {
        stage.scene.remove(old.model)
        actors.delete(id)
        release(old)
      }
    }
    spec = clean
    for (const item of spec.instances) actors.get(item.id)?.apply(item)
  }

  /** Resolves at a successful frame boundary, or false if superseded. Restore saved IDs sequentially. */
  async function load(item: WorldInstance, bytes: ArrayBuffer, name = 'model.glb'): Promise<boolean> {
    if (disposed) return false
    const instance = withInstance(spec, item).instances.find(i => i.id === item.id)!
    cancel()
    const request: Request = { instance, name }
    pending = request
    const other = spec.instances.find(i => i.id !== instance.id)
    let rig: Rig
    try {
      rig = await parse(bytes, name, other && actors.get(other.id)?.cost)
    } catch (error) {
      if (pending !== request) return false
      pending = undefined
      throw error
    }
    if (pending !== request) {
      stage.guard('world-stale', () => releaseTrees(rig.scenes))
      return false
    }
    let candidate: Actor
    try {
      candidate = actor(rig)
    } catch (error) {
      pending = undefined
      stage.guard('world-invalid', () => releaseTrees(rig.scenes))
      throw failure(name, error)
    }
    return new Promise((resolve, reject) => {
      request.ready = { actor: candidate, resolve, reject }
    })
  }

  function frame(aspect: number) {
    return fitShot(worldBounds(actors.values()), aspect, spec.shots[0])
  }

  function render(f: FrameInput, shot: Shot) {
    return stage.draw(f.width, f.height, shot, worldBounds(actors.values()), spec.lights)
  }

  function drawFrame(f: FrameInput) {
    const { shot } = travel(spec, f.time, f.sync, manual)
    manual = false
    for (const a of actors.values()) a.mixer.update(f.dt)
    if (!pending?.ready) return render(f, shot)

    const { instance, ready, name } = pending
    pending = undefined
    const { id } = instance
    const old = actors.get(id)
    const current = spec.instances.find(i => i.id === id)
    const candidate = ready.actor
    let texture: WebGLTexture
    try {
      // Keep transform edits made during decoding. A replacement drops Night Shift motion.
      const next = current ? { ...current, digest: instance.digest, clip: instance.clip } : instance
      if (old || (current && current.digest !== instance.digest)) delete next.role
      candidate.check(next)
      candidate.apply(next)
      const updated = withInstance(spec, next)
      if (old) stage.scene.remove(old.model)
      actors.set(id, candidate)
      stage.scene.add(candidate.model)
      // Check that even a replacement can be framed within the saved camera limits.
      const fitted = frame(f.width / f.height)
      parseWorld({ ...updated, shots: [fitted, updated.shots[1]] })
      const firstAdd = spec.instances.length === 0
      if (firstAdd) updated.shots[0] = fitted
      const view = firstAdd ? fitted : shot
      // Even a hidden replacement must pass a real upload and draw before retiring the old rig.
      candidate.model.visible = true
      texture = render(f, view)
      if (!next.visible) {
        candidate.model.visible = false
        texture = render(f, view)
      }
      spec = updated
    } catch (error) {
      stage.scene.remove(candidate.model)
      actors.delete(id)
      if (old) {
        actors.set(id, old)
        stage.scene.add(old.model)
      }
      release(candidate)
      ready.reject(failure(name, error))
      return render(f, shot)
    }
    if (old) release(old)
    ready.resolve(true)
    return texture
  }

  const draw: Native['draw'] = (f, _v, _src, _s, blend) => {
    if (disposed) return
    present({ uSrc: drawFrame(f), uRes: [f.width, f.height], uPremul: blend && blend !== 'normal' ? 1 : 0 })
    // The composite has a single sampler. Don't let a later resize/dispose guard restore a deleted RT.
    stage.gl.bindTexture(stage.gl.TEXTURE_2D, null)
  }
  function dispose() {
    if (disposed) return
    disposed = true
    cancel()
    for (const a of actors.values()) {
      stage.scene.remove(a.model)
      release(a)
    }
    actors.clear()
    stage.dispose()
  }
  return { draw, dispose, load, edit, frame, manual: () => { manual = true }, get spec() { return spec } }
}
