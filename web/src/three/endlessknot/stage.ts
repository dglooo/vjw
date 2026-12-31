// БЕСКОНЕЧНЫЙ УЗЕЛ · Three.js r187 (MIT). One closed band of molten glass fibres, the packet that runs in it, the beads it sheds.
import {
  BufferAttribute, DataTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, Matrix3, Mesh,
  OrthographicCamera, PlaneGeometry, RawShaderMaterial, RGBAFormat, Scene, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import bandVert from './band.vert?raw'
import bandFrag from './band.frag?raw'
import beadsFrag from './beads.frag?raw'
import beadsVert from './beads.vert?raw'
import glass from './glass.glsl?raw'
import heightFrag from './height.frag?raw'
import opticFrag from './optic.frag?raw'
import { BEADS, PULSES, SPAN, type Take } from './score'
import { tall } from './shots'
import { N } from './weave'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 3 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const GIRTH = [.292, .125] as const, BOX = [6.4, 4, 5] as const
const shared = (src: string) => src.replace('precision highp float;\n', m => m + glass)

/** A rounded flat section, `sides` round it, swept over the line in `parts` parts; the seam lies on the back. */
function sweep(sides: number, parts: number, strands: Float32Array) {
  const power = (x: number) => Math.sign(x) * Math.abs(x) ** (2 / 2.7), ring = Array.from({ length: sides + 1 }, (_, j) => { const a = (j / sides - .25) * 2 * Math.PI; return [power(Math.cos(a)), power(Math.sin(a))] })
  const run = [0]
  for (let j = 1; j <= sides; j++) run.push(run[j - 1] + Math.hypot((ring[j][0] - ring[j - 1][0]) * GIRTH[0], (ring[j][1] - ring[j - 1][1]) * GIRTH[1]))
  const at = new Float32Array(4 * (sides + 1) * (parts + 1)), index = new Uint32Array(6 * sides * parts)
  for (let i = 0, n = 0; i <= parts; i++) for (let j = 0; j <= sides; j++, n += 4) at.set([ring[j][0], ring[j][1], run[j] / run[sides], i * N / parts], n)
  for (let i = 0, n = 0; i < parts; i++) for (let j = 0; j < sides; j++, n += 6) {
    const a = i * (sides + 1) + j, b = a + sides + 1
    index.set([a, b, a + 1, a + 1, b, b + 1], n)
  }
  const g = new InstancedBufferGeometry()
  g.setAttribute('position', new BufferAttribute(at, 4))
  g.setAttribute('aStrand', new InstancedBufferAttribute(strands, 4))
  g.setIndex(new BufferAttribute(index, 1))
  g.instanceCount = strands.length / 4
  return g
}

export function knotStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), val = <T>(value: T) => ({ value })
  const path = new DataTexture(new Float32Array(8 * N), N, 2, RGBAFormat, FloatType)
  path.needsUpdate = true
  const bare = { type: HalfFloatType, depthBuffer: false }
  const world = fit(null, 16, 16, 4), high = fit(null, tile ? 512 : 1024, tile ? 320 : 640, 1), sharp = new WebGLRenderTarget(16, 16, bare)
  const vectors = () => Array.from({ length: PULSES }, () => new Vector4())
  const u = {
    uLine: val(path), uHigh: val(high.texture), uWorld: val(world.texture), uRes: val([16, 16] as readonly number[]), uFocus: val([8, 0, 1]),
    uEyeAt: val(new Vector3(0, 0, 8)), uLook: val(new Matrix3()), uTan: val(new Vector2(1, 1)), uGirth: val(new Vector2(...GIRTH)), uBox: val(new Vector4(...BOX, 0)),
    uPulse: val(vectors()), uSpot: val(vectors()), uSpan: val(SPAN), uOpen: val(0), uTime: val(0), uSwell: val(.15), uWhip: val(0), uHeat: val(0), uHats: val(0), uTick: val(0), uShade: val(1), uCool: val(1), uFlow: val(0),
  }
  const flat = { glslVersion: GLSL3, uniforms: u, depthTest: false, depthWrite: false } as const, solid = { ...flat, depthTest: true, depthWrite: true, side: DoubleSide } as const
  const make = (vertexShader: string, fragmentShader: string, more: object = flat) => new RawShaderMaterial({ ...more, vertexShader, fragmentShader })
  const columns = 12, strands = new Float32Array(Array.from({ length: 2 * columns }, (_, i) => [(i % columns + .5) / columns * 2 - 1, i < columns ? .5 : -.5, i + 1, 1]).flat())
  const whole = sweep(36, N, new Float32Array(4)), split = sweep(8, N / 2, strands)
  const skin = make(bandVert, shared(bandFrag), solid), relief = make(bandVert, heightFrag, { ...solid, uniforms: { ...u, uBox: val(new Vector4(...BOX, 1)) } })
  const drops = new InstancedBufferGeometry(), beads = new InstancedBufferAttribute(new Float32Array(4 * BEADS), 4), life = new InstancedBufferAttribute(new Float32Array(2 * BEADS), 2)
  drops.setAttribute('position', quad.getAttribute('position'))
  drops.setAttribute('aBead', beads)
  drops.setAttribute('aLife', life)
  drops.setIndex(quad.index)
  drops.instanceCount = BEADS
  const stage = new Scene(), plan = new Scene(), lens = new Scene(), band = new Mesh(whole, skin), above = new Mesh(whole, relief), glassy = new Mesh(drops, make(beadsVert, shared(beadsFrag), solid)), print = new Mesh(quad, make(quadVert, opticFrag))
  stage.add(band, glassy)
  plan.add(above)
  lens.add(print)
  for (const m of [band, above, glassy, print]) m.frustumCulled = false

  function go(to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>) {
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    world.setSize(w, h)
    sharp.setSize(w, h)
    u.uRes.value = [w, h]
    if (u.uShade.value > 0) go(high, plan)
    go(world, stage)
    go(sharp, lens)
    return texture(sharp)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() {
      guard('upload', () => {
        for (const g of [split, whole]) {
          band.geometry = g
          draw(16, 16)
        }
      })
    },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, time: number) {
      const s = t.view, aspect = w / h, tan = s.whole ? Math.tan(s.fov * Math.PI / 360) * Math.max(1, 1.64 / aspect) : Math.tan(tall(s.fov, aspect) * Math.PI / 360), jolt = t.thud * +v.orbit
      z.set(s.at[0] - s.eye[0], s.at[1] - s.eye[1], s.at[2] - s.eye[2]).normalize()
      x.crossVectors(z, y.set(...t.above)).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + .003 * jolt, c = Math.cos(roll), k = Math.sin(roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value.set(tan * aspect, tan)
      u.uEyeAt.value.set(...s.eye)
      u.uFocus.value = [s.focus, s.blur * h / 720, 13 * h / 720]
      path.image.data = t.line
      path.needsUpdate = true
      for (let i = 0; i < PULSES; i++) {
        const [at, power, width, tail] = t.pulses.subarray(4 * i, 4 * i + 4), n = 4 * (Math.round(at * N) % N)
        u.uPulse.value[i].set(at, power, width, tail)
        u.uSpot.value[i].set(t.line[n], t.line[n + 1], t.line[n + 2], .8)
      }
      u.uGirth.value.set(GIRTH[0] * (1 + .13 * t.shut), GIRTH[1] * (1 + .1 * t.shut))
      u.uOpen.value = t.open
      u.uShade.value = Math.max(0, 1 - 3 * t.open) * (s.eye[2] < 0 ? .8 : 1) // from behind the whole back lies in the shade
      u.uCool.value = 1 - .45 * t.open
      u.uHeat.value = t.heat
      u.uWhip.value = t.whip
      u.uHats.value = t.hats * +v.shimmer
      u.uTick.value = t.tick % 97
      u.uFlow.value = .35 * time
      u.uTime.value = time
      band.geometry = above.geometry = t.open > .015 ? split : whole
      beads.array.set(t.beads)
      life.array.set(t.life)
      beads.needsUpdate = life.needsUpdate = true
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const m of [band, above, glassy, print]) m.material.dispose()
        for (const o of [whole, split, drops, quad, path, world, high, sharp]) o.dispose()
      })
    },
  }
}
