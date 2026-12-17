import * as T from 'three'
import { KEYS } from '../gl/glstate'
import { hall } from '../world/hall'
import type { Shot, WorldInstance, WorldSpec } from '../world/spec'
import { shotClipping, shotPosition, type Bounds } from '../world/travel'
import { fit, three, type Spike } from './host'

const units = KEYS.filter(k => k.endsWith('.SAMPLER')).length

/** Only core glTF PBR reaches here. Each map consumes a sampler even when two maps share one image. */
export function ground(root: InstanceType<typeof T.Object3D>) {
  root.traverse((o: InstanceType<typeof T.Mesh>) => {
    if (!o.isMesh) return
    for (const material of [o.material].flat()) {
      const maps = Object.values(material).filter((v) => v instanceof T.Texture)
      if (!material.isMeshStandardMaterial || maps.length + Number(!!o.isSkinnedMesh) > units) {
        throw Error('Unsupported World material. Reduce the texture maps and use core glTF PBR.')
      }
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
  const light = lighting(scene)
  let target: ReturnType<typeof fit> | null = null

  function draw(w: number, h: number, shot: Shot, bounds: Bounds, lights: WorldSpec['lights']) {
    const key = light(lights)
    floor?.key.copy(key.color).multiplyScalar(key.intensity)
    const { near, far } = shotClipping(shot, bounds)
    camera.near = floor ? Math.min(near, .06) : near
    camera.far = floor ? Math.max(far, 110) : far
    camera.aspect = w / h
    camera.fov = shot.fov
    camera.position.fromArray(shotPosition(shot))
    camera.lookAt(...shot.target)
    camera.updateProjectionMatrix()
    return guard('world', () => {
      target = fit(target, w, h, 1)
      // r187 otherwise allocates the target on MAX_COMBINED_TEXTURE_IMAGE_UNITS - 1.
      R.state.activeTexture(gl.TEXTURE0)
      R.setRenderTarget(target)
      const previous = R.debug.onShaderError
      try {
        R.debug.onShaderError = (_gl: WebGL2RenderingContext, program: WebGLProgram) => {
          throw Error('World shader failed: ' + gl.getProgramInfoLog(program))
        }
        R.render(scene, camera) // Includes first compile and upload, one automatic colour + depth clear.
        return texture(target)
      } finally {
        R.debug.onShaderError = previous
      }
    })
  }
  function dispose() {
    guard('world-dispose', () => {
      target?.dispose()
      target = null
      floor?.dispose()
    })
  }
  return { gl, scene, camera, floor, draw, guard, dispose }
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
