// РАЗРЯД · Three.js r187 (MIT). Two traced spheres, a cloud of filings on real field lines, and a bolt that lights them all.
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DynamicDrawUsage, FloatType, GLSL3, HalfFloatType, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute,
  LinearFilter, LinearMipmapLinearFilter, Matrix3, MaxEquation, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, Sphere, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import type { Take } from './score'
import { COPPER, shoot, stands, STEEL, tall, type P3 } from './shots'
import { bolts, LAMPS, STRIDE } from './tree'
import metalFrag from './metal.frag?raw'
import fieldGlsl from './field.glsl?raw'
import linesFrag from './lines.frag?raw'
import lightGlsl from './light.glsl?raw'
import eyeGlsl from './eye.glsl?raw'
import hazeFrag from './haze.frag?raw'
import worldFrag from './world.frag?raw'
import boltVert from './bolt.vert?raw'
import boltFrag from './bolt.frag?raw'
import grainVert from './grain.vert?raw'
import grainFrag from './grain.frag?raw'
import sparkVert from './spark.vert?raw'
import sparkFrag from './spark.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 5 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string, part: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part)
const STEPS = 76, AWAY = [9, 9, 9, 0]

const mix = (a: number, b: number, k: number) => a + (b - a) * k

export function arcflashStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2)
  const LINES = tile ? 256 : 1024, GRAINS = tile ? 36000 : 1100000, SPARKS = tile ? 900 : 7000, TILE = tile ? 256 : 1024
  const lines = new WebGLRenderTarget(LINES, STEPS, { type: FloatType, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter })
  const metal = new WebGLRenderTarget(TILE, TILE, { type: HalfFloatType, depthBuffer: false, count: 2, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 4 })
  const haze = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false }), world = fit(null, 16, 16, 1)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true

  const tree = bolts(), stream = new InstancedInterleavedBuffer(tree.data, STRIDE).setUsage(DynamicDrawUsage)
  const val = <T>(value: T) => ({ value })
  const u = {
    uNoise: val(noise), uLines: val(lines.texture), uStuff: val(metal.textures[0]), uSlope: val(metal.textures[1]), uHaze: val(haze.texture), uRes: val([16, 16] as readonly number[]),
    uA: val([-2, 0, 0, COPPER]), uB: val([2, 0, 0, STEEL]), uQ: val(new Float32Array(20)), uRope: val(0), uLamp: val(new Float32Array(LAMPS * 8)), uBolt: val(0), uKey: val([0, 1, 0, 1]),
    uEyeAt: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1]), uFocus: val([2, 0]),
    uFlow: val(0), uGrip: val(0), uGain: val(1), uTurn: val(0), uTremble: val(0), uTick: val(0), uHat: val(0), uLoose: val(0), uCorona: val(0), uThread: val(0), uShock: val([9, 0, 0]),
    uFront: val(0), uLive: val(0), uAge: val(9), uWrithe: val(0), uThick: val(1), uBreak: val(0), uSurge: val([-1, 0]), uGlow: val(0), uShiftA: val(new Vector3()), uShiftB: val(new Vector3()), uStood: val([0, 0, 0, 0]),
    uHitA: val(new Vector3()), uHitB: val(new Vector3()), uSpill: val(9), uSpray: val(0), uBoil: val(0), uSmoke: val(1), uGlare: val(0), uAir: val(0), uSpin: val([0, 0]), uScarA: val(new Float32Array(12)), uScarB: val(new Float32Array(12)),
  }
  const defines = { LINES, STEPS }
  const flat = { glslVersion: GLSL3, uniforms: u, defines, depthTest: false, depthWrite: false } as const
  const pass = (fragment: string) => {
    const s = new Scene(), m = new Mesh(quad, new RawShaderMaterial({ ...flat, vertexShader: quadVert, fragmentShader: fragment }))
    m.frustumCulled = false
    return s.add(m)
  }
  const bake = pass(metalFrag), trace = pass(chunk(linesFrag, fieldGlsl)), smoke = pass(chunk(hazeFrag, fieldGlsl + lightGlsl + eyeGlsl))
  const stage = pass(chunk(worldFrag, fieldGlsl + lightGlsl + eyeGlsl)), light = { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendEquation: AddEquation } as const

  const sheet = () => new InstancedBufferGeometry().copy(quad as never) as InstanceType<typeof InstancedBufferGeometry>
  const steps = sheet(), drops = sheet(), dust = new BufferGeometry()
  for (const [i, name] of ['aFrom', 'aTo', 'aFork'].entries()) steps.setAttribute(name, new InterleavedBufferAttribute(stream, 4, 4 * i))
  steps.instanceCount = 0
  drops.instanceCount = SPARKS
  dust.setAttribute('position', new BufferAttribute(new Uint8Array(GRAINS), 1)) // only the count: a grain knows its place by its number
  dust.boundingSphere = new Sphere()
  const arc = new Mesh(steps, new RawShaderMaterial({ ...flat, ...light, blendEquation: MaxEquation, vertexShader: chunk(boltVert, fieldGlsl + eyeGlsl), fragmentShader: boltFrag }))
  const cloud = new Points(dust, new RawShaderMaterial({ ...flat, ...light, vertexShader: chunk(grainVert, fieldGlsl + lightGlsl + eyeGlsl), fragmentShader: grainFrag }))
  const melt = new Mesh(drops, new RawShaderMaterial({ ...flat, ...light, vertexShader: chunk(sparkVert, fieldGlsl + lightGlsl + eyeGlsl), fragmentShader: sparkFrag }))
  for (const [i, o] of [cloud, arc, melt].entries()) {
    o.frustumCulled = false
    o.renderOrder = i + 1
    stage.add(o)
  }
  let baked = false, drawn = NaN, a0 = -2, b0 = 2

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const
    world.setSize(w, h)
    haze.setSize(...half)
    const go = (to: typeof haze, scene: typeof bake, size: readonly number[]) => {
      u.uRes.value = size
      R.setRenderTarget(to)
      R.render(scene, camera)
    }
    if (!baked) go(metal, bake, [TILE, TILE])
    baked = true
    go(lines, trace, [LINES, STEPS])
    go(haze, smoke, half)
    go(world, stage, [w, h])
    return texture(world)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  const scars = { a: Array.from({ length: 3 }, () => ({ at: AWAY, born: -99 })), b: Array.from({ length: 3 }, () => ({ at: AWAY, born: -99 })) }
  function mark(list: typeof scars.a, at: P3, x0: number, r: number, born: number) {
    list.unshift({ at: [(at[0] - x0) / r, at[1] / r, at[2] / r, 1], born })
    list.pop()
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>) {
      const s = shoot(t.setup, t.u, t.orbit * +v.orbit, t.side, t.gap), aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360)
      const sway = (k: number) => Math.sin(t.time * k) + .5 * Math.sin(t.time * k * 2.3 + k), far = Math.hypot(s.at[0] - s.eye[0], s.at[1] - s.eye[1], s.at[2] - s.eye[2])
      const eye: P3 = [s.eye[0] + .006 * far * sway(.9), s.eye[1] + .006 * far * sway(1.3) + .02 * t.jolt, s.eye[2] + .006 * far * sway(.7)]
      z.set(s.at[0] - eye[0], s.at[1] - eye[1], s.at[2] - eye[2]).normalize()
      x.crossVectors(z, y.set(...s.up)).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + (stands(t.setup, aspect) ? Math.PI / 2 : 0) + .02 * t.jolt * t.side + .005 * sway(1.1), c = Math.cos(roll), k = Math.sin(roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(...eye)
      u.uFocus.value = [s.focus, 17 * s.blur * h / 1080]

      // The spheres hang and drift; mirror charges keep the lines upright on the metal.
      const a = -t.gap / 2 - COPPER, b = t.gap / 2 + STEEL, D = b - a, qa = 1 + .5 * t.pressure, qb = -t.pole * qa
      u.uA.value = [a, 0, 0, COPPER]
      u.uB.value = [b, 0, 0, STEEL]
      const ia = -qb * COPPER / D, ib = -qa * STEEL / D, wild = .5 * (.35 + t.pressure) * (1 - t.rope)
      u.uQ.value.set([a, 0, 0, qa - ia, a + COPPER ** 2 / D, 0, 0, ia, b, 0, 0, qb - ib, b - STEEL ** 2 / D, 0, 0, ib, .5 * Math.sin(t.roam * .7), 1.5 * Math.cos(t.roam), 1.3 * Math.sin(t.roam * .83), wild])
      u.uSpin.value = [.12 * t.roam + 1.1, -.1 * t.roam + .4]
      const key = new Vector3(...s.key).normalize()
      u.uKey.value = [key.x, key.y, key.z, s.cold * t.key]

      if ((drawn !== t.path || t.burst) && (t.struck || t.tense)) {
        // A bolt is laid out for the gap the spheres spring back to.
        const half = (t.tense ? t.gap : t.home) / 2
        ;[a0, b0] = [-half - COPPER, half + STEEL]
        const count = tree.draw(t.form, t.path, { a: a0, b: b0, eye, ahead: [z.x, z.y, z.z], side: t.side }, tile ? .35 : t.tense ? .5 : 1)
        steps.instanceCount = count
        u.uStood.value = [...eye, +(t.form === 'lens')]
        stream.clearUpdateRanges()
        stream.addUpdateRange(0, count * STRIDE)
        stream.needsUpdate = true
        drawn = t.path
      }
      // The spheres have moved since it struck: lamps and feet go with the metal, as every step of the channel does.
      const L = u.uLamp.value, along = (at: number) => at + mix(a - a0, b - b0, Math.min(1, Math.max(0, (at - a0 - COPPER) / (b0 - STEEL - a0 - COPPER))))
      L.set(tree.lamps)
      for (let i = 0; i < L.length; i += 4) L[i] = along(L[i])
      const first: P3 = [L[0], L[1], L[2]], end: P3 = t.form === 'strike' ? [L[LAMPS * 8 - 4], L[LAMPS * 8 - 3], L[LAMPS * 8 - 2]] : [L[4], L[5], L[6]]
      if (t.on && t.age === 0) {
        if (t.form !== 'lens') mark(scars.a, first, a, COPPER, t.sim)
        if (t.form === 'lens') mark(scars.b, first, b, STEEL, t.sim)
        else if (t.form !== 'crown') mark(scars.b, end, b, STEEL, t.sim)
      }
      for (const [list, to] of [[scars.a, u.uScarA.value], [scars.b, u.uScarB.value]] as const) list.forEach((q, i) => to.set([q.at[0], q.at[1], q.at[2], q.at[3] && 1.15 * Math.exp(-.42 * Math.max(0, t.sim - q.born))], 4 * i))
      u.uShiftA.value.set(a - a0, 0, 0)
      u.uShiftB.value.set(b - b0, 0, 0)
      u.uHitA.value.set(...(t.form === 'lens' ? end : first))
      u.uHitB.value.set(...(t.form === 'lens' ? first : end))
      if (t.form === 'lens') u.uHitA.value.copy(u.uHitB.value)
      if (t.form === 'crown') u.uHitB.value.copy(u.uHitA.value)
      u.uSpill.value = t.spill
      u.uBoil.value = t.boil
      u.uSpray.value = t.struck ? +v.spray : 0
      u.uBolt.value = t.light
      u.uGlow.value = Math.max(t.light, .28 * t.thread)
      u.uFront.value = t.front
      u.uGlare.value = t.struck && t.form !== 'channel' ? 1 - t.gone : 0
      u.uLive.value = t.sim * .9
      u.uAge.value = t.age
      u.uWrithe.value = t.writhe
      u.uThick.value = t.thick
      u.uBreak.value = t.gone
      u.uSurge.value = [t.surge, t.near ? .16 : .6]
      u.uCorona.value = t.corona
      u.uThread.value = t.thread
      u.uRope.value = t.rope
      u.uShock.value = t.shock
      u.uSmoke.value = +v.fog * (t.struck && t.near ? .36 : 1)
      u.uAir.value = t.sim * .25
      for (const [name, value] of Object.entries(t.grain)) (u as unknown as Record<string, { value: number }>)[name].value = value
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [bake, trace, smoke, stage]) for (const o of s.children) o.material.dispose()
        for (const o of [quad, steps, drops, dust, lines, metal, haze, world, noise]) o.dispose()
      })
    },
  }
}
