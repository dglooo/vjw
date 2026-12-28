// ПРОБОЙ · Original instanced channels on the shared Three.js r187 (MIT) host.
import {
  CustomBlending, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute,
  LinearMipmapLinearFilter, MaxEquation, Mesh, PerspectiveCamera, PlaneGeometry, RawShaderMaterial,
  Scene, Vector2, Vector4, WebGLRenderTarget,
} from 'three'
import { MODEL_SPIKE } from '../scenes/model'
import type { dischargeMotion } from '../scenes/dischargeMotion'
import { RENDER_LIST, three } from './host'
import { dischargeTree, stride } from './dischargeTree'
import vertexShader from './discharge.vert?raw'
import fragmentShader from './discharge.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST',
  'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST']

export function dischargeStage(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(2 * Math.atan(1 / 3) * 180 / Math.PI, 1, .1, 4)
  const target = new WebGLRenderTarget(16, 16, {
    depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter,
  })
  const geometry = new InstancedBufferGeometry().copy(new PlaneGeometry(2, 2))
  const { tree: data, leaders, storm } = dischargeTree()
  const tree = new InstancedInterleavedBuffer(data, stride)
  geometry.setAttribute('aStart', new InterleavedBufferAttribute(tree, 4, 0))
  geometry.setAttribute('aEnd', new InterleavedBufferAttribute(tree, 4, 4))
  geometry.setAttribute('aBud', new InterleavedBufferAttribute(tree, 4, 8))
  geometry.instanceCount = leaders
  const res = new Vector2(), phase = new Vector4(), rhythm = new Vector4(), snares = new Vector4()
  const strike = new Vector4(1, 0, 0, 1)
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader,
    depthTest: false, depthWrite: false, transparent: true,
    blending: CustomBlending, blendEquation: MaxEquation, blendEquationAlpha: MaxEquation,
    uniforms: {
      uRes: { value: res }, uPhase: { value: phase }, uRhythm: { value: rhythm }, uSnares: { value: snares },
      uBatches: { value: new Vector2(leaders, storm) }, uStrike: { value: strike },
    },
  })
  const arcs = new Mesh(geometry, material)
  arcs.frustumCulled = false
  const scene = new Scene().add(arcs)

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    res.set(w, h)
    target.setSize(w, h)
    R.setRenderTarget(target)
    R.render(scene, camera)
    return texture(target)
  }
  return {
    warm() {
      camera.position.z = 1.5
      guard('upload', () => draw(16, 16))
    },
    render(w: number, h: number, pose: ReturnType<ReturnType<typeof dischargeMotion>>) {
      const { uClock: t, uFlow, uOpen, uBass, uHats, uPunch, uWave, uSnares, impact, direction } = pose
      phase.set(t, uFlow, uOpen, uBass)
      rhythm.set(uHats, uPunch, uWave[0], uWave[1])
      snares.fromArray(uSnares)
      geometry.instanceCount = uOpen >= .8 ? storm : data.length / stride
      const snap = uPunch * direction
      const turn = uOpen * (.195 * Math.sin(1.09 * t) + .096 * Math.cos(1.62 * uFlow) + .126 * snap - .18 * impact)
      const lift = 1 + uOpen * (.13 * impact + .06 * uBass + .057 * uPunch)
      strike.set(lift * Math.cos(turn), lift * Math.sin(turn), impact, direction)
      // Only the branches in front of and behind the contact see parallax.
      const x = .118 * Math.sin(.81 * t) + uOpen * (.254 * Math.sin(.78 * t + 1.3) + .087 * snap)
      const y = .072 * Math.cos(.91 * t) - uOpen * (.153 * Math.cos(.84 * uFlow) + .11 * impact)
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
