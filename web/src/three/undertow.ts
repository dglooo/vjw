// ПРИЛИВ · One instanced draw for the curved shafts and their luminous end faces.
import {
  GLSL3, InstancedBufferGeometry, LinearMipmapLinearFilter, Mesh, PerspectiveCamera,
  PlaneGeometry, RawShaderMaterial, Scene, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MODEL_SPIKE } from '../scenes/model'
import type { pelagiaMotion } from '../scenes/pelagiaMotion'
import { RENDER_LIST, three } from './host'
import vertexShader from './undertow.vert?raw'
import fragmentShader from './undertow.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE']

export function undertowStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(2 * Math.atan(1 / 3) * 180 / Math.PI, 1, .1, 4)
  camera.position.z = 1.5
  const target = new WebGLRenderTarget(16, 16, {
    depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter,
  })
  const unit = mergeGeometries([new PlaneGeometry(1, 1, 8), new PlaneGeometry().translate(1.5, 0, 0)])
  const geometry = new InstancedBufferGeometry().copy(unit)
  geometry.instanceCount = 14400
  const res = new Vector2(), phase = new Vector4(), tide = new Vector3(), strokes = new Vector4(2, 2, 2, 2)
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader,
    depthTest: false, depthWrite: false, transparent: true,
    uniforms: {
      uRes: { value: res }, uPhase: { value: phase }, uTide: { value: tide }, uStrokes: { value: strokes },
    },
  })
  const fibers = new Mesh(geometry, material)
  fibers.frustumCulled = false
  const scene = new Scene().add(fibers)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    res.set(w, h)
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, pose: ReturnType<ReturnType<typeof pelagiaMotion>>, swell: number) {
      const { uClock: t, uOpen: open } = pose
      phase.set(t, pose.uFlow, open, pose.uPressure)
      tide.set(pose.uFlutter, pose.uWave, swell)
      strokes.fromArray(pose.uStrokes)
      const x = .074 * Math.sin(.71 * t) + .14 * open, y = .039 * Math.cos(.86 * t) - .1 * open
      camera.position.set(x, y, 1.5)
      camera.setViewOffset(w, h, -x * h, y * h, w, h)
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        geometry.dispose()
        material.dispose()
        target.dispose()
      })
    },
  }
}
