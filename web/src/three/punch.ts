// ПЕРФОЛЕНТА · Three.js r187 (MIT). A single depth buffer for the coils and flying metal.
import {
  BoxGeometry, DataTexture, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute,
  InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera,
  PlaneGeometry, RawShaderMaterial, RedFormat, RepeatWrapping, Scene, Vector4,
} from 'three'
import type { Density } from '../scenes/density'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import { punchRoll } from './punchRoll'
import vertexShader from './punch.vert?raw'
import fragmentShader from './punch.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING']

export function punchStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const scene = new Scene(), camera = new PerspectiveCamera(2 * Math.atan(1 / 3.85) * 180 / Math.PI, 16 / 9, .05, 36)
  const target = fit(null, 16, 16, 1)
  const roll = punchRoll(), slots = new DataTexture(roll.slots, 256, 9, RedFormat)
  slots.wrapS = RepeatWrapping
  slots.magFilter = slots.minFilter = LinearFilter
  slots.needsUpdate = true
  const noise = new DataTexture(noiseBytes(256, 20261221), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const uniforms = {
    uNoise: { value: noise }, uSlots: { value: slots },
    uMotion: { value: new Vector4(0, 0, 0, 0) }, uCrowd: { value: 0 },
  }
  const params = { glslVersion: GLSL3, vertexShader, fragmentShader, side: DoubleSide, uniforms }

  const strips = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1, 320, 8))
  strips.instanceCount = 4 // three tapes and the light they cast below
  const tape = new Mesh(strips, new RawShaderMaterial(params))
  const cuts = new InstancedBufferAttribute(roll.blanks, 4).setUsage(DynamicDrawUsage)
  const boxes = new InstancedBufferGeometry().copy(new BoxGeometry())
  boxes.setAttribute('cut', cuts)
  boxes.instanceCount = cuts.count
  const chads = new Mesh(boxes, new RawShaderMaterial({ ...params, defines: { BLANK: 1 } }))
  tape.frustumCulled = chads.frustumCulled = false
  scene.add(tape, chads)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, m: Density, dt: number, strength: number) {
      const { travel, time } = roll.update(m, dt, strength)
      slots.needsUpdate = cuts.needsUpdate = true
      uniforms.uMotion.value.set(travel, time, strength * m.sub, strength * m.reese)
      uniforms.uCrowd.value = strength * m.density
      camera.aspect = w / h
      camera.zoom = Math.min(1, camera.aspect / 1.58)
      camera.updateProjectionMatrix()
      return guard('render', () => draw(w, h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        noise.dispose()
        slots.dispose()
        strips.dispose()
        boxes.dispose()
        tape.material.dispose()
        chads.material.dispose()
        target.dispose()
      })
    },
  }
}
