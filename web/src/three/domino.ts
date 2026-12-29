// ДОМИНО · shared Three.js r187 (MIT) renderer.
import {
  AdditiveBlending, BoxGeometry, DoubleSide, DynamicDrawUsage, FrontSide, GLSL3, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, NormalBlending, PerspectiveCamera, PlaneGeometry, RawShaderMaterial, Scene,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Density } from '../scenes/density'
import { MODEL_SPIKE } from '../scenes/model'
import { depth, dominoField, height, width } from './dominoField'
import { fit, RENDER_LIST, three } from './host'
import vertexShader from './domino.vert?raw'
import fragmentShader from './domino.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']

export function dominoStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(15.31, 16 / 9, 1, 120)
  camera.position.set(0, 15.1, 31.76)
  camera.lookAt(0, .4, 0)
  const target = fit(null, 16, 16, 4)
  const field = dominoField()
  const root = new InstancedBufferAttribute(field.roots, 4)
  const lean = new InstancedBufferAttribute(field.lean, 1).setUsage(DynamicDrawUsage)

  function pass(mode: string, shape: InstanceType<typeof PlaneGeometry>, order: number) {
    const geometry = mode === 'FLOOR' ? shape : new InstancedBufferGeometry()
    if (geometry !== shape) {
      geometry.index = shape.index
      geometry.attributes = shape.attributes
      geometry.setAttribute('root', root)
      geometry.setAttribute('lean', lean)
      geometry.instanceCount = lean.count
    }
    const material = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader, fragmentShader,
      uniforms: { uDepth: { value: depth }, uHeight: { value: height } },
      defines: { [mode]: 1 }, side: mode === 'SHADOW' || mode === 'SLAB' ? FrontSide : DoubleSide, forceSinglePass: true,
      transparent: mode === 'FOOT' || mode === 'GLINT',
      blending: mode === 'GLINT' ? AdditiveBlending : NormalBlending,
      depthWrite: mode === 'SLAB',
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    scene.add(mesh)
    return () => { geometry.dispose(); material.dispose() }
  }

  const cleanup = [
    pass('FLOOR', new PlaneGeometry(140, 140), 0),
    pass('SHADOW', new BoxGeometry(width, height, depth), 1),
    pass('SLAB', new RoundedBoxGeometry(width, height, depth, 1, .011), 2),
    pass('FOOT', new PlaneGeometry(1, 1), 3),
    pass('GLINT', new PlaneGeometry(1, 1), 4),
  ]
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    lean.needsUpdate = true
    camera.aspect = w / h
    camera.zoom = Math.min(1, camera.aspect * 9 / 16)
    camera.updateProjectionMatrix()
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, m: Density, dt: number, force: number) {
      field.update(m, dt, force)
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const release of cleanup) release()
        target.dispose()
      })
    },
  }
}
