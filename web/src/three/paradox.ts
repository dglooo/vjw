// ПАРАДОКС · Three.js r187 (MIT). One draw and depth buffer for the flights, lips and openings.
import {
  BoxGeometry, DataTexture, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, RawShaderMaterial, RepeatWrapping, Scene,
} from 'three'
import type { Density } from '../scenes/density'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import { paradoxFlight } from './paradoxFlight'
import vertexShader from './paradox.vert?raw'
import fragmentShader from './paradox.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: true }

export function paradoxStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(2 * Math.atan(.47) * 180 / Math.PI, 16 / 9, .06, 96)
  const target = fit(null, 16, 16, 1)
  const noise = new DataTexture(noiseBytes(512, 232912), 512, 512)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: { uNoise: { value: noise } },
  })
  const flight = paradoxFlight()
  const geometry = new InstancedBufferGeometry().copy(new BoxGeometry())
  const attrs = [flight.centres, flight.sizes, flight.turns].map(a => new InstancedBufferAttribute(a, 4).setUsage(DynamicDrawUsage))
  geometry.setAttribute('centre', attrs[0])
  geometry.setAttribute('extent', attrs[1])
  geometry.setAttribute('turn', attrs[2])
  geometry.instanceCount = flight.count
  const stairs = new Mesh(geometry, material)
  stairs.frustumCulled = false
  scene.add(stairs)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() {
      flight.update(rest, 0, 1)
      guard('upload', () => draw(16, 16))
    },
    render(w: number, h: number, m: Density, dt: number, intensity: number) {
      const { eyeX, push, roll } = flight.update(m, dt, intensity)
      for (const a of attrs) a.needsUpdate = true
      camera.aspect = w / h
      camera.zoom = Math.min(1, camera.aspect / 1.42)
      camera.position.set(eyeX, -.07 * push, -push)
      camera.lookAt(0, 0, -16)
      camera.rotateZ(roll)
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
