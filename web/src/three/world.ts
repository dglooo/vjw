import * as T from 'three'
import { checkMaterial, finishStage, type StageInput } from './finish'
import { floorPlane, hall } from '../world/hall'
import { buildPlace, type Place } from '../world/places'
import { worldMirror } from './mirror'
import type { Shot, WorldInstance, WorldSpec } from '../world/spec'
import { shotClipping, shotPosition, type Bounds } from '../world/travel'
import { fit, three, type Spike } from './host'

/** Only core glTF PBR reaches here. Each map consumes a sampler even when two maps share one image. */
export function ground(root: InstanceType<typeof T.Object3D>, limit?: number) {
  root.traverse((o: InstanceType<typeof T.Mesh>) => {
    if (!o.isMesh) return
    for (const material of [o.material].flat()) {
      checkMaterial(material, !!o.isSkinnedMesh, limit)
    }
    o.frustumCulled = false // Skinned bind-pose boxes can cull a moving character.
  })
  const bounds = new T.Box3().setFromObject(root, true)
  const center = bounds.getCenter(new T.Vector3())
  const size = bounds.getSize(new T.Vector3())
  if (bounds.isEmpty() || !Number.isFinite(size.length()) || size.length() === 0) {
    throw Error('Invalid World bounds. Export a visible mesh.')
  }
  const model = new T.Group()
  const anchor = new T.Group()
  anchor.position.set(-center.x, -bounds.min.y, -center.z)
  const offset = anchor.position.clone()
  anchor.add(root)
  const grounded = bounds.clone().translate(offset)

  // Keep the contact patch out of the framing bounds.
  const patch = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { strength: { value: 1 } },
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetUnits: -2,
      vertexShader: `varying vec2 p;
        void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p; uniform float strength;
        void main(){
          float a=max(0.,exp(-4.*dot(p,p))-.019);
          gl_FragColor=vec4(0.,0.,0.,strength*a*(2.-a));
        }`,
    }),
  )
  patch.rotation.x = -Math.PI / 2
  patch.scale.set(Math.max(size.x, size.y * .25), Math.max(size.z, size.y * .25), 1)
  model.add(anchor, patch)
  function apply(spec: WorldInstance) {
    // The bundled cast uses authored paw contacts and its original rig pivot.
    anchor.position.copy(offset).multiplyScalar(spec.role ? 0 : 1)
    bounds.copy(grounded)
    if (spec.role) bounds.translate(offset.clone().negate())
    patch.visible = !spec.role
    model.position.fromArray(spec.translation)
    model.rotation.set(...spec.rotation.map(T.MathUtils.degToRad), 'XYZ')
    // Keep contact horizontal when the model tilts, and fade it as the object lifts.
    patch.quaternion.copy(model.quaternion).invert()
    patch.rotateY(T.MathUtils.degToRad(spec.rotation[1]))
    patch.rotateX(-Math.PI / 2)
    patch.material.uniforms.strength.value = Math.exp(-Math.abs(spec.translation[1]) * 5 / (size.length() * spec.scale))
    model.scale.setScalar(spec.scale)
    model.visible = spec.visible
  }
  return { model, bounds, apply }
}

export function lighting(scene: InstanceType<typeof T.Scene>) {
  const key = new T.DirectionalLight()
  const fill = new T.HemisphereLight(0x91cdff, 0x687688)
  const rim = new T.DirectionalLight(0x91cdff, 19)
  rim.position.set(1.1, 1.01, -2.2)
  scene.add(key, rim, fill)
  return (lights: WorldSpec['lights']) => {
    key.position.fromArray(lights.key.direction)
    key.intensity = lights.key.intensity
    key.color.set(lights.key.color)
    fill.intensity = lights.fill.intensity
    fill.color.set(lights.fill.color)
    return key
  }
}

/** One per live layer. The runtime owns its actors and disposes their trees separately. */
export function worldStage(gl: WebGL2RenderingContext, spike: Spike, stage?: WorldSpec['stage']) {
  const { R, guard, texture } = three(gl, spike)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera()
  const floor = stage === 'night-shift' ? hall(scene) : undefined
  let groundPlane: ReturnType<typeof floorPlane> | undefined = floor
  const backdrop = (scene.children as InstanceType<typeof T.Object3D>[])
    .filter(node => node !== floor?.floor && !node.isLight)
    .map(node => ({ node, visible: node.visible }))
  let place: Place | undefined
  let reach = 0
  const light = lighting(scene)
  const limit = guard('world-limits', () => Math.min(
    R.capabilities.maxTextures, gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)))
  const finishes = finishStage(R, limit)
  const mirror = worldMirror(R, gl, scene, camera, limit)
  let target: ReturnType<typeof fit> | null = null
  let applied: WorldSpec | undefined
  let status: string | undefined
  let fault: Error | undefined

  function releasePlane() {
    if (floor || !groundPlane) return
    const mesh = groundPlane.floor
    scene.remove(mesh)
    mesh.geometry.dispose()
    mesh.material.dispose()
    groundPlane = undefined
  }
  function replacePlace(settings: WorldSpec['place'], key: InstanceType<typeof T.Vector3>, paint: () => WebGLTexture) {
    const previous = place
    const previousReach = reach
    const priorGround = groundPlane?.floor.visible
    const saved = camera.clone()
    const candidate = settings && buildPlace(settings, key)
    if (previous) previous.group.visible = false
    else for (const item of backdrop) item.visible = item.node.visible
    for (const item of backdrop) item.node.visible = !candidate && item.visible
    place = candidate
    if (candidate) {
      const sphere = candidate.bounds.getBoundingSphere(new T.Sphere())
      reach = sphere.center.length() + sphere.radius
      scene.add(candidate.group)
    }
    let result: WebGLTexture
    try {
      result = paint()
    } catch (error) {
      place = previous
      reach = previousReach
      if (priorGround !== undefined) groundPlane!.floor.visible = priorGround
      else if (!gl.isContextLost()) releasePlane()
      if (applied) light(applied.lights)
      if (previous) previous.group.visible = true
      for (const item of backdrop) item.node.visible = !previous && item.visible
      camera.copy(saved)
      candidate?.dispose(gl.isContextLost())
      throw error
    }
    previous?.dispose()
    return result
  }
  function draw(w: number, h: number, shot: Shot, bounds: Bounds, lights: WorldSpec['lights'],
    input?: StageInput & { replacePlace?: boolean }) {
    if (fault) {
      if (input?.installing || !target) throw fault
      return texture(target)
    }
    if (gl.isContextLost()) throw Error('World context lost.')
    const key = light(lights)
    return guard('world', () => input?.replacePlace ? replacePlace(input.spec.place, key.position, paint) : paint())

    function paint() {
      if (input?.spec.ground) groundPlane ??= floorPlane(scene)
      const showGround = !!floor || !!input?.spec.ground
      if (groundPlane) {
        groundPlane.key.copy(key.color).multiplyScalar(key.intensity)
        groundPlane.floor.visible = showGround
      }
      const { near, far } = shotClipping(shot, bounds)
      camera.near = showGround || place ? Math.min(near, .06) : near
      camera.far = showGround ? Math.max(far, 110) : far
      camera.aspect = w / h
      camera.fov = shot.fov
      camera.position.fromArray(shotPosition(shot))
      // Both eyes are equidistant from the floor origin. The sky writes at infinity.
      if (place) camera.far = Math.max(camera.far, camera.position.length() + reach + 1)
      camera.lookAt(...shot.target)
      camera.updateProjectionMatrix()
      const previous = R.debug.onShaderError
      let shaderError: Error | undefined
      R.debug.onShaderError = (_gl: WebGL2RenderingContext, program: WebGLProgram) => {
        shaderError ??= Error('World shader failed: ' + gl.getProgramInfoLog(program))
      }
      function render(firstUse = false) {
        if (shaderError) throw shaderError
        // A failed candidate or resize must not erase the last good frame.
        const reuse = target && !firstUse && !input?.installing && target.width === w && target.height === h
        const next = reuse ? target : fit(null, w, h, 1)
        try {
          R.state.activeTexture(gl.TEXTURE0)
          R.setRenderTarget(next)
          if (input?.replacePlace && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            throw Error('World place target unavailable.')
          }
          function drawCast() {
            if (shaderError) throw shaderError
            try {
              R.render(scene, camera)
            } catch (error) {
              // r187 can retain a private render list after an exception. Never re-enter this scene.
              fault = Error('World draw stopped. Reload to recover. ' + String(error))
              throw fault
            }
            if (gl.isContextLost()) throw Error('World context lost.')
            if (shaderError) throw shaderError
          }
          // Validate hidden replacements before capturing the visible cast.
          if (input?.hidden) {
            drawCast()
            input.hidden.visible = false
          }
          function beauty() {
            drawCast()
            const result = texture(next)
            if (!result) throw Error('World upload failed.')
            return result
          }
          const result = groundPlane ? mirror.draw(w, h, groundPlane.floor, input, beauty) : beauty()
          if (!showGround) releasePlane()
          if (!reuse) target?.dispose()
          target = next
          return result
        } catch (error) {
          if (!reuse && !gl.isContextLost()) next.dispose()
          throw error
        }
      }
      try {
        if (!input || input.spec === applied) return render()
        // r187 otherwise allocates PMREM on MAX_COMBINED_TEXTURE_IMAGE_UNITS - 1.
        R.state.activeTexture(gl.TEXTURE0)
        try {
          const result = finishes.draw(input, render)
          applied = input.spec
          status = undefined
          return result
        } catch (error) {
          if (input.installing || gl.isContextLost()) throw error
          if (fault) {
            if (target) return texture(target)
            throw error
          }
          status = String(error)
          applied = input.spec // Use the previous materials until another edit.
          shaderError = undefined
          return render()
        }
      } finally {
        R.debug.onShaderError = previous
      }
    }
  }
  function dispose(lost = false) {
    if (lost) {
      place?.dispose(true)
      mirror.dispose(true)
      finishes.dispose(true)
      target = null
      scene.clear()
      return
    }
    guard('world-dispose', () => {
      place?.dispose()
      mirror.dispose(false)
      finishes.dispose(false)
      target?.dispose()
      target = null
      floor?.dispose()
      releasePlane()
    })
  }
  return { gl, scene, camera, floor, draw, guard, dispose, limit, release: finishes.release,
    get status() { return fault?.message ?? status ?? mirror.status } }
}

export function worldBounds(actors: Iterable<ReturnType<typeof ground>>): Bounds {
  const box = new T.Box3()
  for (const { bounds, model } of actors) {
    model.updateMatrix()
    box.union(bounds.clone().applyMatrix4(model.matrix))
  }
  if (box.isEmpty()) return { min: [0, 0, 0], max: [0, 0, 0] }
  return { min: box.min.toArray(), max: box.max.toArray() }
}
