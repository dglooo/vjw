// СГИБ · Three.js r187 (MIT). All folded metal shares one instanced draw.
import {
  DataTexture, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, RawShaderMaterial,
  RepeatWrapping, Scene,
} from 'three'
import type { Density } from '../scenes/density'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { foldField } from './foldField'
import { fit, RENDER_LIST, three } from './host'
import vertexShader from './fold.vert?raw'
import fragmentShader from './fold.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: true }

export function foldStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(2 * Math.atan(5 / 18) * 180 / Math.PI, 16 / 9, .1, 36)
  const target = fit(null, 16, 16, 1)
  const seed = noiseBytes(256, 20261229)
  const noise = new DataTexture(seed, 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, side: DoubleSide, uniforms: { uNoise: { value: noise } },
  })

  const field = foldField(seed)
  const geometry = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1))
  const corners = field.corners.map(c => new InstancedBufferAttribute(c, 4).setUsage(DynamicDrawUsage))
  corners.forEach((c, i) => geometry.setAttribute('corner' + i, c))
  geometry.instanceCount = field.count
  const sheet = new Mesh(geometry, material)
  sheet.frustumCulled = false
  scene.add(sheet)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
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
      for (const c of corners) c.needsUpdate = true
      camera.aspect = w / h
      camera.zoom = Math.min(1, camera.aspect / 1.47)
      camera.updateProjectionMatrix()
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        noise.dispose()
        geometry.dispose()
        material.dispose()
        target.dispose()
      })
    },
  }
}
