// СТОЛБЫ · Three.js r187 (MIT). An endless floor of steel pillars and the acid light under it.
import {
  BufferAttribute, Data3DTexture, DataTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter,
  LinearMipmapLinearFilter, Matrix3, Mesh, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import lensFrag from '../ash/lens.frag?raw'
import opticFrag from '../twice/optic.frag?raw'
import { N } from './field'
import { ray, tall } from './shots'
import skinsFrag from './skins.frag?raw'
import steelGlsl from './steel.glsl?raw'
import pillarVert from './pillar.vert?raw'
import pillarFrag from './pillar.frag?raw'
import dropsVert from './drops.vert?raw'
import dropsFrag from './drops.frag?raw'
import veilFrag from './veil.frag?raw'
import airFrag from './air.frag?raw'
import mixFrag from './mix.frag?raw'
import calmFrag from './calm.frag?raw'
import type { Take } from './score'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 5 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string, part: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part)

export function pillarsStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), val = <T>(value: T) => ({ value })
  const heights = new DataTexture(new Float32Array(4 * N * N), N, N, RGBAFormat, FloatType)
  heights.needsUpdate = true
  const noise = new Data3DTexture(noiseBytes(256).slice(0, 4 * 32 ** 3), 32, 32, 32)
  noise.format = RGBAFormat
  noise.type = UnsignedByteType
  noise.minFilter = noise.magFilter = LinearFilter
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping
  noise.needsUpdate = true
  const side = tile ? 1024 : 2048, bare = { type: HalfFloatType, depthBuffer: false }
  const skin = (n: number) => new WebGLRenderTarget(n, n, { ...bare, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 })
  const tops = skin(side), sides = skin(1024), veil = new WebGLRenderTarget(N, N, { ...bare, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, generateMipmaps: true })
  const world = fit(null, 16, 16, 4), air = new WebGLRenderTarget(16, 16, bare), whole = new WebGLRenderTarget(16, 16, bare), soft = new WebGLRenderTarget(16, 16, bare), sharp = new WebGLRenderTarget(16, 16, bare)
  const u = {
    uField: val(heights), uTop: val(tops.texture), uSide: val(sides.texture), uVeil: val(veil.texture), uNoise: val(noise), uAir: val(air.texture), uWorld: val(world.texture), uSoft: val(soft.texture), uBlurred: val(air.texture), uRes: val([16, 16] as readonly number[]),
    uEyeAt: val(new Vector3(0, 9, 0)), uFocus: val([9, 5, 18]), uLook: val(new Matrix3()), uTan: val([1, 1]), uHome: val(new Vector2()), uGap: val(.04), uKey: val(new Vector3(0, 1, 0)), uCold: val([1, 1] as readonly number[]), uAcid: val(1), uFar: val(34), uDeep: val([-4, 24, .27, 0]), uPool: val([0, 0, 1, 0] as readonly number[]), uMist: val([1, 1, 0, 1] as readonly number[]), uTime: val(0), uFrame: val(0),
    uLeap: val([new Vector4(0, 0, 9, 0), new Vector4(0, 0, 9, 0)]), uCount: val([0, 0] as readonly number[]),
  }
  const flat = { glslVersion: GLSL3, uniforms: u, defines: { STEPS: tile ? 14 : 22 }, depthTest: false, depthWrite: false } as const
  const pass = (fragment: string, more = {}) => {
    const s = new Scene(), m = new Mesh(quad, new RawShaderMaterial({ ...flat, vertexShader: quadVert, fragmentShader: fragment, ...more }))
    m.frustumCulled = false
    return s.add(m)
  }
  const shared = (src: string) => chunk(src, steelGlsl)
  const lay = pass(skinsFrag), brush = pass(skinsFrag, { defines: { SIDE: 1 } }), level = pass(shared(veilFrag)), haze = pass(shared(airFrag)), join = pass(shared(mixFrag)), calm = pass(calmFrag)
  const fromWhole = { uniforms: { ...u, uWorld: val(whole.texture) } }, lens = pass(lensFrag, fromWhole), optic = pass(opticFrag, fromWhole)
  // Three faces each, the nearest pillars first. Tops and sides are two draws: in one shader together they cost four times as much.
  const order = Array.from({ length: N * N }, (_, i) => [i % N - N / 2, Math.floor(i / N) - N / 2]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
  const cells = new InstancedBufferAttribute(new Float32Array(order.flat()), 2), stage = new Scene()
  const faces = (kinds: readonly number[], define: string) => {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(kinds.flatMap(f => [-1, -1, f, 1, -1, f, 1, 1, f, -1, 1, f])), 3))
    g.setIndex(kinds.flatMap((_, n) => [0, 1, 2, 0, 2, 3].map(i => i + 4 * n)))
    g.setAttribute('aCell', cells)
    return new Mesh(g, new RawShaderMaterial({ ...flat, defines: { [define]: 1 }, depthTest: true, depthWrite: true, side: DoubleSide, vertexShader: steelGlsl + pillarVert, fragmentShader: shared(pillarFrag) }))
  }
  const beads = new InstancedBufferGeometry(), defines = { HATS: 90 }
  beads.setAttribute('position', quad.getAttribute('position'))
  beads.setIndex(quad.index)
  beads.instanceCount = 420
  const oil = new Mesh(beads, new RawShaderMaterial({ ...flat, defines, depthTest: true, depthWrite: true, side: DoubleSide, vertexShader: steelGlsl + dropsVert, fragmentShader: shared(dropsFrag) }))
  stage.add(faces([1, 2], 'SIDES'), faces([0], 'TOPS'), oil)
  for (const m of stage.children) m.frustumCulled = false

  let ready = false
  function go(to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, size: readonly number[]) {
    u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    if (!ready) {
      go(tops, lay, [side, side])
      go(sides, brush, [1024, 1024])
      ready = true
    }
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const
    for (const t of [world, whole, sharp]) t.setSize(w, h)
    for (const t of [air, soft]) t.setSize(...half)
    go(veil, level, [N, N])
    go(world, stage, [w, h])
    go(air, haze, half)
    go(whole, join, [w, h])
    go(soft, lens, half)
    go(air, calm, half) // the haze is in the picture already: its target is free
    go(sharp, optic, [w, h])
    return texture(sharp)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, time: number) {
      const s = t.view, aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360), jolt = t.thud * +v.orbit
      z.set(s.at[0] - s.eye[0], s.at[1] - s.eye[1], s.at[2] - s.eye[2]).normalize()
      x.crossVectors(z, y.set(...(s.up ?? [0, 1, 0]))).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + .004 * jolt, c = Math.cos(roll), k = Math.sin(roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(s.eye[0], s.eye[1] + .03 * jolt, s.eye[2])
      u.uHome.value.set(Math.round(s.eye[0]), Math.round(s.eye[2]))
      u.uFocus.value = [s.focus, s.blur * h / 1080, (s.form === 'well' ? 24 : 14) * h / 1080] // the gather spreads its samples over the whole limit: a small one leaves no comb
      // The light keeps its place to the lens: at a cut it hangs where the steel shows it.
      const a = Math.atan2(z.x, -z.z), [kx, ky, kz] = ray(s.key[0], s.key[1])
      u.uKey.value.set(kx * Math.cos(a) - kz * Math.sin(a), ky, kz * Math.cos(a) + kx * Math.sin(a))
      u.uCold.value = s.cold
      u.uAcid.value = s.acid
      u.uPool.value = [s.eye[0] - z.z / Math.hypot(z.x, z.z) * s.pool[0] + z.x / Math.hypot(z.x, z.z) * s.pool[1], s.eye[2] + z.x / Math.hypot(z.x, z.z) * s.pool[0] + z.z / Math.hypot(z.x, z.z) * s.pool[1], s.pool[2], s.pool[3] * (1 - t.shut)]
      u.uDeep.value = s.form === 'well' ? [Math.min(-.6, s.eye[1] - 5), 12, 1, 1] : [...s.deep, 0] // in the fall the light stays ahead of the lens, until it is there
      u.uMist.value = [s.mist[0] * +v.mist, s.mist[1], s.mist[2] * +v.mist, s.mist[3]]
      u.uGap.value = s.form === 'well' ? .014 : .04 - .024 * t.shut
      u.uTime.value = time
      u.uFrame.value = Math.floor(time * 24) % 64
      t.leaps.forEach((l, i) => u.uLeap.value[i].set(...l.at, l.since, l.force))
      u.uCount.value = t.leaps.map(l => l.count % 97)
      heights.image.data = t.steel.data
      heights.needsUpdate = true
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [stage, lay, brush, level, haze, join, lens, calm, optic]) for (const o of s.children) o.material.dispose()
        for (const m of stage.children) m.geometry.dispose()
        for (const o of [quad, heights, noise, tops, sides, veil, world, air, whole, soft, sharp]) o.dispose()
      })
    },
  }
}
