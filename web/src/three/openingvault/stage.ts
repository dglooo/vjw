// СВОД · Three.js r187 (MIT). A cathedral of star openings, one inside the other to infinity: every stone is one instanced bar.
import {
  AddEquation, BufferAttribute, CustomBlending, Data3DTexture, DoubleSide, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter,
  Matrix3, Mesh, OneFactor, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, UnsignedByteType, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import { bar, blocks, PITCH, RIBS, RINGS, TIERS } from './blocks'
import { tall } from './shots'
import starGlsl from './star.glsl?raw'
import stoneVert from './stone.vert?raw'
import stoneFrag from './stone.frag?raw'
import dustVert from './dust.vert?raw'
import dustFrag from './dust.frag?raw'
import airFrag from './air.frag?raw'
import mixFrag from './mix.frag?raw'
import type { Take } from './score'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 3 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const shared = (src: string) => /precision highp sampler3D;\n/.test(src) ? src.replace(/precision highp sampler3D;\n/, m => m + starGlsl) : src.replace(/precision highp int;\n/, m => m + starGlsl)

export function vaultStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), val = <T>(value: T) => ({ value }), defines = { TIERS, STEPS: tile ? 12 : 20 }
  const noise = new Data3DTexture(noiseBytes(256).slice(0, 4 * 32 ** 3), 32, 32, 32)
  noise.format = RGBAFormat
  noise.type = UnsignedByteType
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = true
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping
  noise.needsUpdate = true
  const world = fit(null, 16, 16, 4), air = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false }), whole = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false })
  const u = {
    uTier: val(new Float32Array(4 * TIERS)), uRings: val([...RINGS, ...RIBS]), uFirst: val(0), uSign: val(1), uStart: val(0), uTime: val(0), uLight: val(1), uTravel: val(0), uEyeAt: val(new Vector3()), uRake: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1]),
    uNoise: val(noise), uWorld: val(world.texture), uAir: val(air.texture), uRes: val([16, 16] as readonly number[]), uFrame: val(0), uMist: val(1), uCore: val(1), uDust: val(new Vector3()), uPulse: val([0, 0] as readonly number[]),
  }
  const flat = { glslVersion: GLSL3, uniforms: u, defines, depthTest: false, depthWrite: false } as const
  const pass = (fragmentShader: string) => {
    const m = new Mesh(quad, new RawShaderMaterial({ ...flat, vertexShader: quadVert, fragmentShader: shared(fragmentShader) }))
    m.frustumCulled = false
    return new Scene().add(m)
  }
  const haze = pass(airFrag), join = pass(mixFrag), stage = new Scene(), one = bar(), all = blocks()
  const stones = new InstancedBufferGeometry()
  stones.setAttribute('position', new BufferAttribute(one.position, 3))
  stones.setAttribute('aBevel', new BufferAttribute(one.bevel, 3))
  stones.setIndex(one.index)
  for (const [name, data] of [['aLine', all.line], ['aMitre', all.mitre], ['aCut', all.cut], ['aMark', all.mark]] as const) stones.setAttribute(name, new InstancedBufferAttribute(data, 4))
  const grains = new InstancedBufferGeometry(), bytes = noiseBytes(64)
  grains.setAttribute('position', quad.getAttribute('position'))
  grains.setIndex(quad.index)
  grains.setAttribute('aSeed', new InstancedBufferAttribute(Float32Array.from({ length: 4 * (tile ? 500 : 1500) }, (_, i) => (bytes[2 * i] + bytes[2 * i + 1] / 256) / 256), 4))
  stage.add(
    new Mesh(stones, new RawShaderMaterial({ ...flat, depthTest: true, depthWrite: true, side: DoubleSide, vertexShader: starGlsl + stoneVert, fragmentShader: shared(stoneFrag) })),
    new Mesh(grains, new RawShaderMaterial({ ...flat, depthTest: true, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, side: DoubleSide, vertexShader: starGlsl + dustVert, fragmentShader: dustFrag })),
  )
  for (const m of stage.children) m.frustumCulled = false

  function go(to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, size: readonly number[]) {
    u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const
    for (const t of [world, whole]) t.setSize(w, h)
    air.setSize(...half)
    go(world, stage, [w, h])
    go(air, haze, half)
    go(whole, join, [w, h])
    return texture(whole)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    /** Where the axis meets the picture: the light, or the dark below when the lens looks back. */
    end() {
      const e = u.uLook.value.elements, [tx, ty] = u.uTan.value, q = -Math.sign(e[8]) || 1
      return [.5 - .5 * q * e[2] / Math.max(.05, Math.abs(e[8])) / tx, .5 - .5 * q * e[5] / Math.max(.05, Math.abs(e[8])) / ty]
    },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, time: number) {
      const s = t.view, aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360), c = Math.cos(s.pitch)
      z.set(Math.sin(-s.yaw) * c, Math.sin(s.pitch), -Math.cos(s.yaw) * c * t.sign).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const a = x.clone().multiplyScalar(Math.cos(s.roll)).addScaledVector(y, Math.sin(s.roll))
      y.multiplyScalar(Math.cos(s.roll)).addScaledVector(x, -Math.sin(s.roll))
      u.uLook.value.set(a.x, y.x, z.x, a.y, y.y, z.y, a.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(s.eye[0], s.eye[1], 0)
      u.uTier.value = t.tiers
      u.uFirst.value = t.first % 2240 // the pattern of the tiers and of their rays comes round without a seam
      u.uSign.value = t.sign
      u.uStart.value = (t.way - t.first) * PITCH
      u.uTravel.value = t.way * PITCH % (32 / .96)
      u.uTime.value = time % 1000
      u.uFrame.value = Math.floor(time * 60) % 64
      u.uLight.value = t.light
      u.uRake.value.set(...t.rake)
      u.uDust.value.set(t.way * PITCH % 9, .012 + t.streak, t.spark)
      u.uPulse.value = t.pulse
      u.uMist.value = +v.mist
      u.uCore.value = t.light
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [stage, haze, join]) for (const o of s.children) o.material.dispose()
        for (const m of stage.children) m.geometry.dispose()
        for (const o of [quad, noise, world, air, whole]) o.dispose()
      })
    },
  }
}
