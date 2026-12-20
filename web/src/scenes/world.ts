// Loaded lazily with Three. Each live layer (including outgoing scenes) owns one runtime.
import * as T from 'three'
import { createDirector } from '../world/take'
import type { FrameInput } from '../frame'
import type { Native } from '../gl/scene'
import { ground, worldBounds, type worldStage } from '../three/world'
import { parse, releaseTrees, type AssetCost } from '../three/worldAsset'
import { parseWorld, parseWorldEdit, type Shot, type WorldInstance, type WorldSpec } from '../world/spec'
import { fitShot } from '../world/travel'
import { modelComposite } from './model'

type Stage = ReturnType<typeof worldStage>
type Rig = Awaited<ReturnType<typeof parse>>

function actor(rig: Rig, stage: Stage) {
  const base = ground(rig.scene, stage.limit)
  const mixer = new T.AnimationMixer(rig.scene)
  const paws = ['FFL', 'FFR', 'FFBL', 'FFBR'].map(name => rig.scene.getObjectByName(name))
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
    stage.release?.(rig.scene)
    releaseTrees([base.model, ...rig.scenes])
  }
  const clips = rig.animations.map((clip: InstanceType<typeof T.AnimationClip>) => clip.name) as string[]
  return { ...base, root: rig.scene, clips, paws, mixer, apply, check, dispose, cost: rig.cost as AssetCost }
}

type Actor = ReturnType<typeof actor>
type Request = {
  instance: WorldInstance
  restoring: boolean
  name: string
  ready?: { actor: Actor; resolve(ok: boolean): void; reject(error: Error): void }
}

function withInstance(spec: WorldSpec, instance: WorldInstance) {
  const instances = [...spec.instances]
  const i = instances.findIndex(item => item.id === instance.id)
  if (i < 0) instances.push(instance)
  else instances[i] = instance
  const assets = [...new Set(instances.map(item => item.digest))]
  return parseWorldEdit(spec, { ...spec, instances, assets })
}

function failure(name: string, cause: unknown) {
  return Error(`${name}: ${String(cause)}. Check the model or choose another GLB.`, { cause })
}

export function createWorld(stage: Stage, initial: WorldSpec, afterDecode: (work: () => void) => void = work => work(),
  clock?: () => number) {
  let spec = parseWorld(initial)
  const actors = new Map<string, Actor>()
  const present = modelComposite()
  const night = spec.stage === 'night-shift'
  let view = spec.shots[0]
  let width = 0, height = 0
  let restorePlace = !!spec.place
  let placeError: string | undefined
  let manual = false
  let disposed = false
  // Request identity is the generation token, even when two loads target the same ID.
  let pending: Request | undefined
  const camera = createDirector(() => spec, actors, () => !pending && !disposed && !stage.gl.isContextLost(), clock)

  function release(a: Actor) {
    stage.guard('world-actor', a.dispose)
  }
  function cancel() {
    camera.direction.invalidate()
    const ready = pending?.ready
    pending = undefined
    if (ready) {
      release(ready.actor)
      ready.resolve(false)
    }
  }

  // Draw with the current cast and pose. Never advance camera time or mixers on an edit.
  function installPlace(next: WorldSpec) {
    stage.draw(width || stage.gl.drawingBufferWidth, height || stage.gl.drawingBufferHeight,
      view, worldBounds(actors.values()), next.lights, { spec: next, actors, installing: true, replacePlace: true })
    placeError = undefined
    restorePlace = false
  }

  // Scalar edits and reorders retain the mixer and any load still targeting this instance.
  function edit(next: WorldSpec, restoring = false) {
    const clean = parseWorldEdit(spec, next)
    if (disposed || clean.stage !== spec.stage) throw Error('Recreate the World stage.')
    for (const item of clean.instances) {
      if (!spec.instances.some(old => old.id === item.id && old.digest === item.digest)) {
        if (restoring) continue
        throw Error('Use load to add or replace a model.')
      }
      actors.get(item.id)?.check(item)
    }
    if (spec.place?.kind !== clean.place?.kind || spec.place?.seed !== clean.place?.seed) installPlace(clean)
    for (const { id, digest } of spec.instances) {
      if (clean.instances.some(item => item.id === id && item.digest === digest)) continue
      if (pending?.instance.id === id) cancel()
      const old = actors.get(id)
      if (old) {
        stage.scene.remove(old.model)
        actors.delete(id)
        release(old)
      }
    }
    camera.direction.invalidate()
    spec = clean
    for (const item of spec.instances) actors.get(item.id)?.apply(item)
  }

  /** Resolves at a successful frame boundary, or false if superseded. Restore saved IDs sequentially. */
  async function load(item: WorldInstance, bytes: ArrayBuffer, name = 'model.glb', restoring = false): Promise<boolean> {
    if (disposed) return false
    const instance = withInstance(spec, item).instances.find(i => i.id === item.id)!
    cancel()
    const request: Request = { instance, name, restoring }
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
      afterDecode(() => stage.guard('world-stale', () => releaseTrees(rig.scenes)))
      return false
    }
    let candidate: Actor
    try {
      candidate = actor(rig, stage)
    } catch (error) {
      pending = undefined
      afterDecode(() => stage.guard('world-invalid', () => releaseTrees(rig.scenes)))
      throw failure(name, error)
    }
    return new Promise((resolve, reject) => {
      request.ready = { actor: candidate, resolve, reject }
    })
  }

  function frame(aspect: number, shot = spec.shots[0]) {
    return fitShot(worldBounds(actors.values()), aspect, shot)
  }

  function pose(instances: WorldInstance[], motion: ReturnType<typeof camera.frame>['cast']) {
    if (!motion || !stage.floor) return
    stage.scene.fog.density = .037 + .113 * Math.max(0, (motion.t - .7) / .3) ** 2
    for (const paw of stage.floor.paws) paw.y = 10
    for (const contact of stage.floor.contacts) contact.w = 0
    for (const item of instances) {
      const a = actors.get(item.id)
      if (!a || !item.role) continue
      const runner = item.role === 'runner'
      if (runner) {
        a.model.position.fromArray(item.translation).add(motion.at)
        a.model.rotation.y = T.MathUtils.degToRad(item.rotation[1]) + motion.facing
      }
      a.mixer.setTime(runner ? motion.gait : motion.idle)
      if (item.visible) {
        const { paws, contacts } = stage.floor
        const { x, y, z } = a.model.position
        const angle = a.model.rotation.y + (runner ? 0 : 1.24 + Math.PI / 2)
        contacts[runner ? 1 : 0].set(x, z, angle, item.scale * Math.exp(-Math.abs(y) / item.scale))
        a.paws.forEach((paw, j) => paw?.getWorldPosition(paws[(runner ? 4 : 0) + j]))
      }
    }
  }

  function drawFrame(f: FrameInput, bass: number, drop: number) {
    width = f.width
    height = f.height
    if (restorePlace) {
      // Validate a saved place separately, even when the first actor is ready on frame one.
      restorePlace = false
      try {
        installPlace(spec)
      } catch (error) {
        if (stage.gl.isContextLost()) throw error
        placeError = 'Place unavailable. ' + String(error)
      }
    }
    const { shot, cast: motion } = camera.frame(f, bass, drop, manual)
    view = shot
    manual = false
    for (const item of spec.instances) {
      if (!item.role) actors.get(item.id)?.mixer.update(f.dt)
    }
    function render(view: Shot, current = spec, hidden?: Actor) {
      pose(current.instances, motion)
      return stage.draw(f.width, f.height, view, worldBounds(actors.values()), current.lights,
        { spec: current, actors, installing: current !== spec, hidden: hidden?.model })
    }
    if (!pending?.ready) return render(shot)

    const { instance, ready, name, restoring } = pending
    pending = undefined
    const { id } = instance
    const old = actors.get(id)
    const current = spec.instances.find(i => i.id === id)
    const candidate = ready.actor
    let texture: WebGLTexture
    try {
      // Keep transform edits made during decoding. A replacement drops Night Shift motion.
      const next = current ? { ...current, digest: instance.digest, clip: restoring ? current.clip : instance.clip } : instance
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
      view = firstAdd ? fitted : shot
      // Even a hidden replacement must pass a real upload and draw before retiring the old rig.
      candidate.model.visible = true
      texture = render(view, updated, next.visible ? undefined : candidate)
      spec = updated
    } catch (error) {
      stage.scene.remove(candidate.model)
      actors.delete(id)
      if (old) {
        actors.set(id, old)
        stage.scene.add(old.model)
      }
      // Loss can precede the owner's abort event. Skip release and the fallback draw.
      if (stage.gl.isContextLost()) {
        ready.resolve(false)
        return
      }
      release(candidate)
      ready.reject(failure(name, error))
      return render(shot)
    }
    if (old) release(old)
    ready.resolve(true)
    return texture
  }

  const draw: Native['draw'] = (f, _v, _src, sources, blend) => {
    if (disposed) return
    let uSrc: WebGLTexture | undefined
    try {
      uSrc = drawFrame(f, sources?.bass ?? 0, f.dropTarget === null ? 0 : sources?.drop ?? 0)
    } catch (error) {
      if (stage.gl.isContextLost()) return
      throw error
    }
    if (!uSrc) return
    present({ uNight: !!night, uSrc, uRes: [f.width, f.height], uPremul: blend && blend !== 'normal' ? 1 : 0 })
    // The composite has a single sampler. Don't let a later resize/dispose guard restore a deleted RT.
    stage.gl.bindTexture(stage.gl.TEXTURE_2D, null)
  }
  function dispose(lost = false) {
    if (disposed) return
    disposed = true
    camera.direction.invalidate()
    if (lost) {
      // No more GL guards on a lost context. The app reloads this page.
      pending?.ready?.resolve(false)
      pending = undefined
      actors.clear()
      stage.dispose(true)
      return
    }
    cancel()
    for (const a of actors.values()) {
      stage.scene.remove(a.model)
      release(a)
    }
    actors.clear()
    stage.dispose()
  }
  return { draw, dispose, load, edit, frame, cancel, direction: camera.direction, clips: (id: string) => actors.get(id)?.clips,
    get status() { return placeError ?? stage.status }, get destination() { return camera.destination }, get traveling() { return camera.traveling },
    get view() { return view }, manual: () => { manual = true }, get spec() { return spec } }
}
