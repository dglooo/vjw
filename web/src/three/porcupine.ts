// ДИКОБРАЗ · Three.js r187 (MIT). One depth-tested draw, including the small flying chips.
import {
  BufferAttribute, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PerspectiveCamera, RawShaderMaterial, Scene,
} from 'three'
import type { Density } from '../scenes/density'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import { focal, porcupineField } from './porcupineField'
import vertexShader from './porcupine.vert?raw'
import fragmentShader from './porcupine.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: true }

export function porcupineStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(2 * Math.atan(470 / focal) * 180 / Math.PI, 16 / 9, 100, 3200)
  const target = fit(null, 16, 16, 4)
  const field = porcupineField()
  const root = new InstancedBufferAttribute(field.root, 4).setUsage(DynamicDrawUsage)
  const tip = new InstancedBufferAttribute(field.tip, 4).setUsage(DynamicDrawUsage)
  const geometry = new InstancedBufferGeometry()
  // Recess the shoulders behind the leading ridge to expose two more facets at the heel.
  const a = [0, 0, 0], b = [1, 0, 0], u = [.3, 1, 0], l = [.3, -1, 0]
  const f = [.19, 0, .74], r = [.19, 0, -.74]
  const vertices = [f, b, u, f, l, b, f, u, a, f, a, l, r, u, b, r, b, l, r, a, u, r, l, a]
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices.flat()), 3))
  geometry.computeVertexNormals()
  geometry.setAttribute('root', root)
  geometry.setAttribute('tip', tip)
  geometry.setAttribute('metal', new InstancedBufferAttribute(field.metal, 3))
  geometry.instanceCount = root.count
  const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader })
  const mass = new Mesh(geometry, material)
  mass.frustumCulled = false
  scene.add(mass)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    root.needsUpdate = tip.needsUpdate = true
    camera.aspect = w / h
    camera.zoom = Math.min(1, camera.aspect * 9 / 16)
    camera.updateProjectionMatrix()
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() {
      field.update(rest, 0, 1)
      guard('upload', () => draw(16, 16))
    },
    render(w: number, h: number, music: Density, dt: number, force: number) {
      field.update(music, dt, force)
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
