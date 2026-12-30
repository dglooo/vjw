// ЖИДКИЙ КУБ · Three.js r187 (MIT). One traced mass of metal on black water; the loose drops and cubes ride in the same picture.
import {
  AddEquation, CustomBlending, DataTexture, DynamicDrawUsage, GLSL3, HalfFloatType, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter, Matrix3, Mesh, OneFactor, OrthographicCamera,
  PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import { drops, DROPS, STRIDE } from './drops'
import type { Take } from './score'
import { cast, shoot, tall, type Setup } from './shots'
import { NODES, ROPES, splash, type P3, type Seat, type Shape } from './splash'
import fieldGlsl from './field.glsl?raw'
import volumeGlsl from './volume.glsl?raw'
import volumeFrag from './volume.frag?raw'
import studioGlsl from './studio.glsl?raw'
import worldFrag from './world.frag?raw'
import dropVert from './drop.vert?raw'
import dropFrag from './drop.frag?raw'
import lensFrag from './lens.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 5 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string, part: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part)

export function quicksilverStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2)
  const cells = tile ? [64, 40, 48] : [112, 72, 80], tiles = tile ? [8, 6] : [10, 8], sheet = [cells[0] * tiles[0], cells[1] * tiles[1]]
  const grid = new WebGLRenderTarget(sheet[0], sheet[1], { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
  const world = fit(null, 16, 16, 1), soft = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false }), sharp = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false })
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true

  const liquid = splash(), loose = drops(), stream = new InstancedInterleavedBuffer(loose.data, STRIDE).setUsage(DynamicDrawUsage)
  const val = <T>(value: T) => ({ value })
  const u = {
    uNoise: val(noise), uField: val(grid.texture), uRes: val([16, 16] as readonly number[]),
    uKnot: val(liquid.knots), uBall: val(liquid.balls), uWeb: val(liquid.webs), uHalf: val([1, .85, 1, 0]), uPit: val([0, 0, 0, 1]), uDent: val([0, 0, 1, 0]), uRing: val([0, 0, 0, .012]), uBead: val(1), uFlow: val(0), uRise: val([0, 1]), uSide: val(1), uRear: val(0),
    uLow: val(new Vector3()), uSpan: val(new Vector3(1, 1, 1)),
    uEyeAt: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1]), uBack: val([1, 0]), uBand: val([0, 0, 0, 1] as readonly number[]), uLamp: val([1, 1, .66, 0]), uRipple: val(new Float32Array(32)), uCalm: val(1), uSwim: val(0),
    uSharp: val(world.texture), uSoft: val(soft.texture), uFocus: val([3, 0]),
  }
  const defines = { ROPES, NODES, CELLS_X: `${cells[0]}.`, CELLS_Y: `${cells[1]}.`, CELLS_Z: `${cells[2]}.`, TILES_X: `${tiles[0]}.`, TILES_Y: `${tiles[1]}.` }
  const flat = { glslVersion: GLSL3, uniforms: u, defines, depthTest: false, depthWrite: false } as const
  const pass = (fragment: string, more = {}) => {
    const s = new Scene(), m = new Mesh(quad, new RawShaderMaterial({ ...flat, ...more, vertexShader: quadVert, fragmentShader: fragment }))
    m.frustumCulled = false
    return s.add(m)
  }
  const carve = pass(chunk(volumeFrag, volumeGlsl + fieldGlsl)), depth = { depthTest: true, depthWrite: true }, stage = pass(chunk(worldFrag, volumeGlsl + fieldGlsl + studioGlsl), depth), lens = pass(lensFrag), print = pass(lensFrag, { defines: { MERGE: 1 } })
  const sheets = new InstancedBufferGeometry().copy(quad as never) as InstanceType<typeof InstancedBufferGeometry>
  for (const [name, size, at] of [['aAt', 4, 0], ['aTurn', 4, 4], ['aKind', 2, 8]] as const) sheets.setAttribute(name, new InterleavedBufferAttribute(stream, size, at))
  sheets.instanceCount = DROPS
  // First their images in the water, then the drops themselves.
  for (const mirror of [1, 0]) {
    const light = mirror ? { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendEquation: AddEquation, depthTest: true, depthWrite: false } : depth
    const m = new Mesh(sheets, new RawShaderMaterial({ ...flat, ...light, uniforms: { ...u, uMirror: val(mirror) }, vertexShader: chunk(dropVert, volumeGlsl + studioGlsl), fragmentShader: chunk(dropFrag, volumeGlsl + studioGlsl) }))
    m.frustumCulled = false
    m.renderOrder = 2 - mirror
    stage.add(m)
  }

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const
    world.setSize(w, h)
    sharp.setSize(w, h)
    soft.setSize(...half)
    const go = (to: typeof grid, scene: typeof carve, size: readonly number[]) => {
      u.uRes.value = size
      R.setRenderTarget(to)
      R.render(scene, camera)
    }
    go(grid, carve, sheet)
    go(world, stage, [w, h])
    go(soft, lens, half)
    go(sharp, print, [w, h])
    return texture(sharp)
  }
  let laid: Setup | undefined, seed = NaN, shape: Shape | undefined
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>) {
      const s = shoot(t.setup, t.u, t.orbit * +v.orbit, t.side), aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360)
      z.set(s.at[0] - s.eye[0], s.at[1] - s.eye[1], s.at[2] - s.eye[2]).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const c = Math.cos(s.roll), k = Math.sin(s.roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(...s.eye)
      const far = Math.hypot(z.x, z.z)
      u.uBack.value = [-z.x / far, -z.z / far]
      u.uBand.value = [s.band[0], s.band[1], s.band[2] * t.slit, s.band[3]]
      u.uLamp.value = [s.lamp[0] * (1 + t.flare), s.lamp[1], s.lamp[2], s.lamp[3]]

      // The solid, its wound and what leaps out of it, mirrored with the shot and drawn together as the solid shrinks.
      const role = cast(t.setup), k3 = t.size, half: P3 = [role.half[0] * k3, role.half[1] * k3, role.half[2] * k3], flip = ([x, y, z]: P3): P3 => [t.side * x, y, z], at = role.seat.at
      const seat: Seat = { at: [t.side * at[0] * k3, at[1] * k3 + t.rise, at[2] * k3], along: flip(role.seat.along), up: role.seat.up, out: flip(role.seat.out), size: role.seat.size * k3 }
      if (laid !== t.setup || seed !== t.seed) shape = role.shape(t.seed)
      ;[laid, seed] = [t.setup, t.seed]
      liquid.lay(shape!, seat, t.reach, t.sim, t.fall)
      const [pu, pv, size, depth] = shape!.pit, open = Math.min(1, t.out)
      u.uSide.value = t.side
      u.uRear.value = s.rear
      u.uRise.value = [t.rise, t.side]
      u.uHalf.value = [...half, role.kind]
      u.uPit.value = [0, 1, 2].map(q => seat.at[q] + seat.size * (seat.along[q] * pu + seat.up[q] * pv)).concat(size * seat.size)
      u.uDent.value = [...seat.out, depth * open * seat.size]
      u.uRing.value = [t.wave[0], t.wave[1], t.swell, t.bevel]
      u.uBead.value = t.bead
      u.uFlow.value = t.sim
      u.uSwim.value = t.time
      u.uCalm.value = t.calm
      u.uRipple.value.set(t.rings)
      u.uFocus.value = [s.focus, 9 * s.blur * h / 1080]
      loose.lay({ ...seat, at: [t.side * k3, 0, k3], up: [0, 1, 0], along: [-t.side, 0, 0], out: [0, 0, 1], size: 1 }, [0, half[1], 0], t.sim, t.swarm, +v.satellites)
      stream.needsUpdate = true
      const lo = liquid.low, hi = liquid.high, wide = role.kind === 3 ? (t.side > 0 ? [1.85, 2.72] : [2.72, 1.85]) : [half[0], half[0]] // the stairs are not even
      const a = [Math.min(lo[0], -wide[0]), 0, Math.min(lo[2], -half[2])].map(q => Math.max(-4, q - .08)), b = [Math.max(hi[0], wide[1]), Math.max(hi[1], 2 * half[1] + t.rise), Math.max(hi[2], half[2])].map(q => Math.min(4, q + .08))
      a[1] = -.12
      b[1] = Math.max(b[1], .1)
      u.uLow.value.set(a[0], a[1], a[2])
      u.uSpan.value.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [carve, stage, lens, print]) for (const o of s.children) o.material.dispose()
        for (const o of [quad, sheets, grid, world, soft, sharp, noise]) o.dispose()
      })
    },
  }
}
