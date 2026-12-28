// МАЯТНИКИ · Three.js r187 (MIT). One draw, a projected wire and an analytic sphere per pendulum.
import {
  Color, DataTexture, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, RawShaderMaterial,
  RepeatWrapping, Scene,
} from 'three'
import type { Density } from '../scenes/density'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import { focal, pendulumField } from './pendulumField'
import vertexShader from './pendulums.vert?raw'
import fragmentShader from './pendulums.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: true }

export function pendulumsStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(2 * Math.atan(.5 / focal) * 180 / Math.PI, 16 / 9, 1, 4096)
  scene.background = new Color(1, .35, .002)
  const target = fit(null, 16, 16, 1)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const uHeight = { value: 16 }
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uNoise: { value: noise }, uHeight },
  })
  const field = pendulumField()
  const geometry = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1))
  const bobs = new InstancedBufferAttribute(field.bobs, 3, false, 2).setUsage(DynamicDrawUsage)
  const pins = new InstancedBufferAttribute(field.pins, 3, false, 2).setUsage(DynamicDrawUsage)
  geometry.setAttribute('bob', bobs)
  geometry.setAttribute('pin', pins)
  geometry.instanceCount = field.count * 2
  const row = new Mesh(geometry, material)
  row.frustumCulled = false
  scene.add(row)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() {
      field.update(rest, 0, 1, camera.aspect)
      guard('upload', () => draw(16, 16))
    },
    render(w: number, h: number, music: Density, dt: number, force: number) {
      field.update(music, dt, force, w / h)
      bobs.needsUpdate = pins.needsUpdate = true
      uHeight.value = h
      camera.aspect = w / h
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
