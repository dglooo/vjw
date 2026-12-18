import * as T from 'three'
import { auxiliaryPass, type StageInput } from './finish'
import { fit } from './host'

type Camera = InstanceType<typeof T.PerspectiveCamera>
type Renderer = InstanceType<typeof T.WebGLRenderer>

// Both World floors are horizontal. Use Lengyel's oblique near plane in mirror-camera
// space so only the part of a moving rig above the contact plane can be reflected.
export function reflect(camera: Camera, eye: Camera, matrix: InstanceType<typeof T.Matrix4>, height = 0) {
  if (!(camera.position.y - height > .001)) return false
  eye.copy(camera, false)
  eye.position.y = 2 * height - camera.position.y
  const direction = camera.getWorldDirection(new T.Vector3())
  direction.y *= -1
  eye.up.y *= -1
  eye.lookAt(direction.add(eye.position))
  eye.updateMatrixWorld()

  const plane = new T.Plane(new T.Vector3(0, 1, 0), -height).applyMatrix4(eye.matrixWorldInverse)
  const c = new T.Vector4(...plane.normal.toArray(), plane.constant)
  const q = new T.Vector4(Math.sign(c.x), Math.sign(c.y), 1, 1).applyMatrix4(eye.projectionMatrixInverse)
  const denominator = c.dot(q)
  if (!(denominator > .0001) || !Number.isFinite(denominator)) return false
  c.multiplyScalar(2 / denominator)
  const e = eye.projectionMatrix.elements
  e[2] = c.x
  e[6] = c.y
  e[10] = c.z + 1
  e[14] = c.w
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  matrix.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
  return matrix.elements.every(Number.isFinite) && eye.projectionMatrix.determinant() !== 0
}

// r187 cannot unwind its render list stack after an in-draw throw. Block further
// captures on that renderer, including incoming layers, until context recovery.
const faults = new WeakMap<Renderer, string>()

export function worldMirror(R: Renderer, gl: WebGL2RenderingContext, scene: InstanceType<typeof T.Scene>,
  camera: Camera, limit: number) {
  const eye = new T.PerspectiveCamera()
  let target: ReturnType<typeof fit> | undefined
  let unsupported = false
  let status: string | undefined

  function draw(w: number, h: number, floor: InstanceType<typeof T.Mesh>, input: StageInput | undefined,
    beauty: () => WebGLTexture) {
    const ground = input?.spec.ground
    const wet = ground?.mode === 'wet' && ground.strength > 0
    const u = floor.material.uniforms
    const visible = floor.visible
    let next = target
    let success = false
    try {
      if (wet && !unsupported && !faults.has(R) &&
          reflect(camera, eye, u.mirrorMatrix.value, floor.position.y)) {
        const scale = Math.min(.5, 640 / w, 360 / h)
        const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale))
        const resize = target?.width !== width || target?.height !== height
        if (resize) next = fit(null, width, height, 1)
        floor.visible = false
        try {
          auxiliaryPass(R, () => {
            R.state.activeTexture(gl.TEXTURE0)
            R.setRenderTarget(next)
            if (resize && (limit < 1 || gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)) {
              unsupported = true
              return
            }
            try {
              R.render(scene, eye)
            } catch (error) {
              faults.set(R, String(error))
            }
          })
        } catch {
          unsupported = true
        } finally {
          floor.visible = visible
        }
        if (gl.isContextLost()) throw Error('World context lost.')
        if (!unsupported && !faults.has(R)) {
          const anchors = u.anchors.value
          for (let i = 0; i < anchors.length; i++) {
            const spec = input?.spec.instances[i]
            const actor = spec && !spec.role && input?.actors.get(spec.id)
            if (actor && actor.model.visible) anchors[i].copy(actor.model.position)
            else anchors[i].set(0, 10, 0)
          }
          u.texel.value.set(1 / width, 1 / height)
          u.mirror.value = next.texture
          u.frost.value = ground.roughness
          u.wet.value = ground.strength
        }
      }
      const result = beauty()
      status = !wet ? undefined : unsupported ? 'Reduced ground. Half-float target unavailable.'
        : faults.has(R) ? 'Reduced ground. Reload for reflections. ' + faults.get(R) : undefined
      success = true
      return result
    } finally {
      u.wet.value = u.frost.value = 0
      u.mirror.value = null
      if (success && wet && !status) {
        if (target !== next) target?.dispose()
        target = next
      } else {
        if (target !== next && !gl.isContextLost()) next?.dispose()
        if (success) dispose(false)
      }
    }
  }
  function dispose(lost: boolean) {
    if (!lost) target?.dispose()
    target = undefined
  }
  return { draw, dispose, get status() { return status } }
}
