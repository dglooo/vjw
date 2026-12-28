// РАСПОР · Three.js r187 (MIT). The steel writes depth before the antialiased ribbons and their pins.
import {
  BoxGeometry, BufferAttribute, DataTexture, DynamicDrawUsage, GLSL3, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera,
  RawShaderMaterial, RepeatWrapping, Scene,
} from 'three'
import type { Density } from '../scenes/density'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { braceField, focal } from './braceField'
import { fit, RENDER_LIST, three } from './host'
import vertexShader from './brace.vert?raw'
import fragmentShader from './brace.frag?raw'
import wireVertex from './braceString.vert?raw'
import wireFragment from './braceString.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']
const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: true }

function ribbon() {
  const pos: number[] = [], indices: number[] = []
  function row(t: number, pin: number, join: boolean) {
    const i = pos.length / 3
    pos.push(-1, t, pin, 1, t, pin)
    if (join) indices.push(i - 2, i - 1, i, i, i - 1, i + 1)
  }
  for (let i = 0; i <= 88; i++) row(i / 88, 0, i > 0)
  for (const t of [0, 1]) {
    row(t, -1, false)
    row(t, 1, true)
  }
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geometry.setIndex(indices)
  return geometry
}

export function braceStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(2 * Math.atan(470 / focal) * 180 / Math.PI, 16 / 9, 100, 4000)
  const target = fit(null, 16, 16, 1)
  const field = braceField()
  const noise = new DataTexture(noiseBytes(256, 20261229), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const metal = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: { uNoise: { value: noise } },
  })
  const steel = new InstancedMesh(new BoxGeometry(), metal, field.matrices.length)
  steel.instanceMatrix.setUsage(DynamicDrawUsage)
  const uHeight = { value: 16 }
  const gold = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: wireVertex, fragmentShader: wireFragment, transparent: true, depthWrite: false,
    uniforms: { uHeight, uPlucks: { value: field.plucks }, uRipple: { value: field.ripple } },
  })
  const geometry = ribbon()
  const start = new InstancedBufferAttribute(field.start, 4).setUsage(DynamicDrawUsage)
  const end = new InstancedBufferAttribute(field.end, 4).setUsage(DynamicDrawUsage)
  geometry.setAttribute('startPin', start)
  geometry.setAttribute('endPin', end)
  geometry.instanceCount = start.count
  const strings = new Mesh(geometry, gold)
  strings.frustumCulled = steel.frustumCulled = false
  scene.add(steel, strings)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    for (let i = 0; i < field.matrices.length; i++) steel.setMatrixAt(i, field.matrices[i])
    steel.instanceMatrix.needsUpdate = start.needsUpdate = end.needsUpdate = true
    camera.aspect = w / h
    camera.zoom = .923 * Math.min(1, camera.aspect * 9 / 16)
    camera.updateProjectionMatrix()
    uHeight.value = h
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
        steel.dispose()
        steel.geometry.dispose()
        metal.dispose()
        noise.dispose()
        geometry.dispose()
        gold.dispose()
        target.dispose()
      })
    },
  }
}
