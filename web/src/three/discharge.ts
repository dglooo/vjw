// ПРОБОЙ · Original instanced channels on the shared Three.js r187 (MIT) host.
import {
  CustomBlending, DynamicDrawUsage, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer,
  InterleavedBufferAttribute, LinearMipmapLinearFilter, MaxEquation, Mesh, PerspectiveCamera,
  PlaneGeometry, RawShaderMaterial, Scene, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import type { Stroke } from '../scenes/dischargeMotion'
import { MODEL_SPIKE } from '../scenes/model'
import { RENDER_LIST, three } from './host'
import { dischargeTree, stride } from './dischargeTree'
import vertexShader from './discharge.vert?raw'
import fragmentShader from './discharge.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST',
  'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST']

export function dischargeStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(2 * Math.atan(1 / 3) * 180 / Math.PI, 1, .1, 4)
  camera.position.z = 1.5
  const plate = () => new WebGLRenderTarget(16, 16, {
    depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter,
  })
  let target = plate(), previous = plate()
  const geometry = new InstancedBufferGeometry().copy(new PlaneGeometry(2, 2))
  const tree = dischargeTree()
  const stream = new InstancedInterleavedBuffer(tree.data, stride).setUsage(DynamicDrawUsage)
  geometry.setAttribute('aStart', new InterleavedBufferAttribute(stream, 4, 0))
  geometry.setAttribute('aEnd', new InterleavedBufferAttribute(stream, 4, 4))
  geometry.instanceCount = 1
  const res = new Vector2(), weld = new Vector3()
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader,
    depthTest: false, depthWrite: false, transparent: true,
    blending: CustomBlending, blendEquation: MaxEquation, blendEquationAlpha: MaxEquation,
    uniforms: { uRes: { value: res }, uWeld: { value: weld } },
  })
  const arcs = new Mesh(geometry, material)
  arcs.frustumCulled = false
  const scene = new Scene().add(arcs)
  let current: Stroke | undefined

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    res.set(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    afterglow: () => texture(previous),
    render(w: number, h: number, stroke: Stroke) {
      // Preserve the old channels while their charge decays. Each new wave
      // redraws just one of the two plates, including all its forks.
      if (current && current !== stroke) [previous, target] = [target, previous]
      const sameSize = target.width === w && target.height === h
      if (current === stroke && sameSize) return texture(target)
      if (current !== stroke) {
        const { count, hub } = tree.draw(stroke)
        weld.set(hub[0], hub[1], stroke.kind === 'drop' ? 1 : stroke.kind === 'leader' ? 0 : .39)
        geometry.instanceCount = count
        stream.clearUpdateRanges()
        stream.addUpdateRange(0, count * stride)
        stream.needsUpdate = true
        current = stroke
      }
      return guard('render', () => draw(w, h), sameSize ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        geometry.dispose()
        material.dispose()
        target.dispose()
        previous.dispose()
      })
    },
  }
}
