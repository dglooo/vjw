// КОРА · Three.js r187 (MIT). Bark as a ray-marched solid of torn leaves, one small moving map of it per frame, and a macro lens.
import { BufferAttribute, BufferGeometry, DataTexture, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix3, Mesh, OrthographicCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, Vector3, WebGLRenderTarget } from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import lensFrag from '../twice/lens.frag?raw'
import opticFrag from '../twice/optic.frag?raw'
import type { Take } from './score'
import { DEEP, LID, seamGlsl, shoot, SILL, tall } from './shots'
import grainFrag from './grain.frag?raw'
import patchGlsl from './patch.glsl?raw'
import fieldFrag from './field.frag?raw'
import slopeFrag from './slope.frag?raw'
import rindGlsl from './rind.glsl?raw'
import nearFrag from './near.frag?raw'
import rindFrag from './rind.frag?raw'
import resinGlsl from './resin.glsl?raw'
import motesVert from './motes.vert?raw'
import motesFrag from './motes.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string, part: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part)

/** The march is the price of this scene: it runs a little smaller than the picture. The lens and the silver hide it. */
const MARCH = .75

export function rindStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2)
  const SIZE = tile ? 256 : 1024, GRAIN = tile ? 256 : 1024
  const map = { type: HalfFloatType, depthBuffer: false }
  const raw = new WebGLRenderTarget(SIZE, SIZE, map), field = new WebGLRenderTarget(SIZE, SIZE, map), near = new WebGLRenderTarget(8, 8, { ...map, minFilter: LinearFilter })
  const grain = new WebGLRenderTarget(GRAIN, GRAIN, { ...map, count: 2, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 4 })
  const motes = new WebGLRenderTarget(16, 16, map), world = fit(null, 16, 16, 1), blurred = fit(null, 16, 16, 1)
  const optic = new WebGLRenderTarget(16, 16, { ...map, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.needsUpdate = true

  const val = <T>(value: T) => ({ value })
  const u = {
    uNoise: val(noise), uField: val(field.texture), uRaw: val(raw.texture), uStuff: val(grain.textures[0]), uSlope: val(grain.textures[1]), uNear: val(near.texture), uMotes: val(motes.texture), uWorld: val(world.texture), uBlurred: val(blurred.texture),
    uRes: val([16, 16] as readonly number[]), uFocus: val([2, 40, 40]), uSize: val(SIZE), uPatch: val([0, 0, 10, 10] as readonly number[]), uWide: val([10, 0]), uWave: val(new Float32Array(16)),
    uGap: val(.15), uMain: val(.2), uShut: val(20), uEye: val(0), uSwell: val(0), uBreath: val(0), uAir: val(1), uTick: val(0), uTremble: val(0), uThrow: val(1),
    uEyeAt: val(new Vector3()), uThroat: val([0, 0, 0]), uLook: val(new Matrix3()), uTan: val([1, 1]), uBend: val([0, 0] as readonly number[]), uSim: val(0), uFar: val(24), uHigh: val(1), uHoleA: val(0), uHoleB: val(1.6), uSink: val(0),
    uRim: val([0, 1, 0, 1]), uGlow: val(1), uWet: val(1), uSmoke: val(.05), uSky: val(0), uResin: val([0, 0, 0, 0] as readonly number[]), uNeck: val(3), uHair: val(0), uDusk: val([0, 0]), uDrift: val(0),
  }
  const defines = { DEEP: DEEP.toFixed(3), SILL: SILL.toFixed(3), LID: LID.toFixed(3), DY: '.17' }
  const pass = (fragment: string) => {
    const s = new Scene(), m = new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: u, defines, vertexShader: quadVert, fragmentShader: fragment, depthTest: false, depthWrite: false }))
    m.frustumCulled = false
    s.add(m)
    return s
  }
  const solid = 'uniform vec2 uRes;\n' + patchGlsl + seamGlsl + rindGlsl
  const bake = pass(grainFrag), lay = pass(chunk(fieldFrag, patchGlsl + seamGlsl)), steep = pass(chunk(slopeFrag, patchGlsl)), reach = pass(chunk(nearFrag, solid)), bark = pass(chunk(rindFrag, solid).replace('RESIN', resinGlsl)), iris = pass(lensFrag), front = pass(opticFrag)
  const specks = new BufferGeometry(), dust = new Scene()
  specks.setAttribute('position', new BufferAttribute(new Float32Array(3 * (tile ? 200 : 900)), 3))
  const loose = new Points(specks, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: u, defines, vertexShader: chunk(motesVert, patchGlsl), fragmentShader: motesFrag, depthTest: false, depthWrite: false }))
  loose.frustumCulled = false
  dust.add(loose)
  const scenes = [bake, lay, steep, reach, dust, bark, iris, front]
  let baked = false, light = 0

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    const part = (k: number) => [Math.ceil(w * k), Math.ceil(h * k)] as const, most = part(MARCH), half = part(1 / 2), eighth = part(1 / 8)
    world.setSize(...most)
    motes.setSize(...most)
    optic.setSize(w, h)
    blurred.setSize(...half)
    near.setSize(...eighth)
    const go = (to: typeof field, scene: typeof bake, size: readonly number[]) => {
      u.uRes.value = size
      R.setRenderTarget(to)
      R.render(scene, camera)
    }
    if (!baked) go(grain, bake, [GRAIN, GRAIN])
    baked = true
    go(raw, lay, [SIZE, SIZE])
    go(field, steep, [SIZE, SIZE])
    go(near, reach, eighth)
    go(motes, dust, most)
    go(world, bark, most)
    go(blurred, iris, half)
    go(optic, front, [w, h])
    return texture(optic)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    level: () => light,
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>) {
      const s = shoot(t.setup, t.u, t.orbit * +v.orbit, t.side, t.fallen, t.take), fov = tall(s.fov, w / h), tan = Math.tan(fov * Math.PI / 360)
      // Handheld, and it rides on the bark: a blow lifts and tilts it.
      const sway = (k: number) => Math.sin(t.time * k) + .5 * Math.sin(t.time * k * 2.3 + k), far = Math.hypot(s.at[0] - s.eye[0], s.at[1] - s.eye[1], s.at[2] - s.eye[2])
      const eye = [s.eye[0] + .008 * far * sway(.9), s.eye[1] + .008 * far * sway(1.3) + .11 * t.jolt, s.eye[2] + .008 * far * sway(.7)] as const
      z.set(s.at[0] - eye[0], s.at[1] - eye[1], s.at[2] - eye[2]).normalize()
      x.crossVectors(z, y.set(...s.up)).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + .05 * t.jolt * t.side + .006 * sway(1.1), [c, k] = [Math.cos(roll), Math.sin(roll)], r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * w / h, tan]
      u.uEyeAt.value.set(...eye)
      u.uBend.value = s.bend
      u.uSim.value = t.sim
      u.uSky.value = s.sky
      u.uDusk.value = [t.on && s.dusk ? .45 : 0, s.dusk]
      // It hangs, swings, and a blow makes it jump on its thread.
      u.uResin.value = [s.resin[0] + .03 * sway(1.6), s.resin[1], s.resin[2] - .08 * t.heavy + .1 * t.jolt, s.resin[3]]
      u.uNeck.value = 3.4 + t.heavy
      const [px0, pz, wide, long] = s.patch, more = Math.max(1, w / h / 1.8) // a wide stage sees more bark
      u.uPatch.value = [px0, pz, wide * more, long]
      u.uWide.value = s.wide ? [s.wide * more, 1] : [wide * more, 0]
      const rim = new Vector3(...s.rim).normalize()
      u.uRim.value = [rim.x, rim.y, rim.z, s.cold * t.cold]
      light = t.light
      u.uGlow.value = t.glow * s.glow
      u.uWet.value = +v.soak
      u.uSmoke.value = .05 * +v.fog
      // A blow lands where the lens looks.
      u.uWave.value.set(t.blows.map((b, i) => b + (i % 4 < 2 ? s.at[2 * (i % 4)] : 0)))
      for (const [name, value] of Object.entries(t.bark)) (u as unknown as Record<string, { value: number }>)[name].value = value
      if (s.main) u.uMain.value = s.main
      u.uThroat.value = t.throat
      u.uSink.value = s.eye[1] < -SILL ? -SILL - s.eye[1] : 0
      const px = h / 1080
      u.uFocus.value = [s.focus, 24 * s.blur * px, 44 * px]
      return guard('render', () => draw(w, h), optic.width === w && optic.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const x of scenes) for (const o of x.children) o.material.dispose()
        for (const o of [quad, specks, raw, field, near, grain, motes, world, blurred, optic, noise]) o.dispose()
      })
    },
  }
}
