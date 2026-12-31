// ДЕВЯТЬ ЛЕЗВИЙ · Three.js r187 (MIT). The relief, its one shadow, the shaft under it and the filings.
import {
  AdditiveBlending, BufferAttribute, DepthTexture, GLSL3, HalfFloatType, InstancedBufferGeometry, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Mesh, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, UnsignedIntType, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import filingsFrag from './filings.frag?raw'
import filingsVert from './filings.vert?raw'
import { ash } from './ground'
import reliefFrag from './relief.frag?raw'
import reliefVert from './relief.vert?raw'
import { HANDS, type Take } from './score'
import { tall } from './shots'
import skinFrag from './skin.frag?raw'
import { BINDU, CELLS, figure, FRAMES, type Mesh as Solid, PARTS, shaft, STRETCH } from './yantra'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 4 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const VEIL = 8000, BURST = 1500, REACH = 9, SHADE = 2048

export function bladesStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE), val = <T>(value: T) => ({ value })
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), size = tile ? 512 : 1024
  const skins = [0, 1].map(() => new WebGLRenderTarget(size, size, { type: HalfFloatType, depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 }))
  const depth = new DepthTexture(SHADE, SHADE, UnsignedIntType)
  depth.compareFunction = LessEqualCompare
  depth.minFilter = depth.magFilter = LinearFilter
  const shade = new WebGLRenderTarget(SHADE, SHADE, { depthTexture: depth }), world = fit(null, 16, 16, 4)
  const vec4s = (n: number) => Array.from({ length: n }, () => new Vector4())
  const u = {
    uRes: val([16, 16] as readonly number[]), uClip: val(new Matrix4()), uSun: val(new Matrix4()), uSkin: val(skins[0].texture), uDust: val(skins[1].texture), uShade: val(depth), uTime: val(0), uClose: val(1),
    uPose: val(new Float32Array(4 * PARTS)), uHeat: val(new Float32Array(PARTS)), uShape: val([STRETCH, 1.6, 0, 0] as readonly number[]), uEye: val(new Vector3(0, 9, 5)), uKey: val(new Vector3(0, 1, 0)),
    uLamp: val(vec4s(3)), uGlint: val([0, 0, 1, 5] as readonly number[]), uStar: val(new Vector4()), uTip: val(vec4s(HANDS + 1)), uThrow: val(vec4s(HANDS + 1)),
  }
  const defines = { PARTS, CELLS: CELLS.length, FRAMES: FRAMES.length, VEIL, BURST, HANDS }
  const solid = (m: Solid, count?: number, copies = 0) => {
    const g = new InstancedBufferGeometry()
    for (const [name, list, n] of [['position', m.position, 3], ['normal', m.normal, 3], ['centre', m.centre, 2], ['data', m.data, 4]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), n))
    g.instanceCount = copies || 1
    if (count) g.setDrawRange(0, count)
    return g
  }
  const body = figure(), blades = body.data.filter((x, i) => i % 4 === 0 && x < CELLS.length).length, stage = new Scene(), dark = new Scene()
  const put = (g: InstanceType<typeof PlaneGeometry> | InstanceType<typeof InstancedBufferGeometry>, more: Record<string, number> = {}, casts = true) => {
    const base = { glslVersion: GLSL3, defines: { ...defines, ...more }, vertexShader: reliefVert }
    const m = new Mesh(g, new RawShaderMaterial({ ...base, uniforms: u, fragmentShader: reliefFrag }))
    stage.add(m)
    if (casts) dark.add(new Mesh(g, new RawShaderMaterial({ ...base, uniforms: { ...u, uClip: u.uSun }, fragmentShader: 'precision highp float;\nout vec4 frag;\nvoid main() { frag = vec4(1.); }' })))
    return m
  }
  put(solid(body))
  const under = [put(solid(shaft(), undefined, 8), { SHAFT: 1 }, false), put(solid(body, blades, 3), { DEEP: 1 }, false)]
  put(ash(), { ASH: 1 }, false)
  const grains = new InstancedBufferGeometry()
  grains.setAttribute('position', quad.getAttribute('position'))
  grains.setIndex(quad.index)
  grains.instanceCount = VEIL + HANDS * BURST
  stage.add(new Mesh(grains, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: u, defines, vertexShader: filingsVert, fragmentShader: filingsFrag, transparent: true, premultipliedAlpha: true, blending: AdditiveBlending, depthWrite: false })))
  const lay = [{}, { DUST: 1 }].map(defines => new Scene().add(new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { uRes: u.uRes }, defines, vertexShader: quadVert, fragmentShader: skinFrag, depthTest: false, depthWrite: false }))))
  for (const s of [stage, dark, ...lay]) for (const m of s.children) m.frustumCulled = false

  let ready = false
  function go(to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, w: number, h: number) {
    u.uRes.value = [w, h]
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    if (!ready) lay.forEach((s, i) => go(skins[i], s, size, size))
    ready = true
    world.setSize(w, h)
    go(shade, dark, SHADE, SHADE)
    go(world, stage, w, h)
    return texture(world)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, time: number) {
      const s = t.view, aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360), shake = .06 * t.jolt * +v.orbit
      const eye = u.uEye.value.set(s.eye[0], s.eye[1] - shake, s.eye[2])
      z.set(s.at[0], s.at[1], s.at[2]).sub(eye).normalize()
      x.crossVectors(z, y.set(...(s.up ?? [0, 1, 0]))).normalize()
      y.crossVectors(x, z)
      const c = Math.cos(s.roll), k = Math.sin(s.roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      const a = 1 / tan / aspect, b = 1 / tan, near = .12, far = 70, m = (far + near) / (far - near), n = 2 * far * near / (far - near)
      u.uClip.value.set(a * r.x, a * r.y, a * r.z, -a * r.dot(eye), b * y.x, b * y.y, b * y.z, -b * y.dot(eye), m * z.x, m * z.y, m * z.z, -m * z.dot(eye) - n, z.x, z.y, z.z, -z.dot(eye))
      const side = s.key[0] * Math.PI / 180, up = s.key[1] * Math.PI / 180, key = u.uKey.value.set(Math.cos(up) * Math.sin(side), Math.sin(up), -Math.cos(up) * Math.cos(side))
      r.set(key.z, 0, -key.x).normalize()
      y.crossVectors(key, r)
      u.uSun.value.set(r.x / REACH, r.y / REACH, r.z / REACH, 0, y.x / REACH, y.y / REACH, y.z / REACH, 0, -key.x / 16, -key.y / 16, -key.z / 16, 0, 0, 0, 0, 1)
      u.uPose.value = t.pose
      u.uHeat.value = t.heat
      u.uTime.value = time
      const open = t.open * t.open * (3 - 2 * t.open)
      u.uShape.value = [STRETCH - .18 * open, 1.6 - 1.05 * open, open, .5 * time + .8 * t.weight]
      u.uClose.value = 1 - open
      u.uGlint.value = [t.glint, t.flutter * (t.tense ? .3 : 1), +v.embers, s.key[2] * (1 - .8 * t.sunk)]
      u.uLamp.value[0].set(0, t.pose[4 * BINDU] + .12, 0, .5 * t.heat[BINDU] * (1 + 1.6 * t.sunk))
      u.uLamp.value[1].set(t.veil[0], t.veil[1] + .25, t.veil[2], .75 * (1 - t.sunk))
      u.uLamp.value[2].set(0, s.form === 'well' ? -5 : -1.2, 0, (s.form === 'well' ? 6 : 15) * open)
      u.uStar.value.set(0, t.pose[4 * BINDU] + .1, 0, .7 + .5 * t.heat[BINDU])
      u.uTip.value[0].set(...t.veil, 0)
      u.uThrow.value[0].set(.25, -1.05, t.sunk < .5 && !t.on ? 1 : 0, .05)
      t.hands.forEach((h, i) => {
        u.uTip.value[i + 1].set(...h.at, h.since)
        u.uThrow.value[i + 1].set(h.dir[0], h.dir[1], h.force * (1 + .001 * (h.count % 89)), h.wide)
      })
      for (const o of under) o.visible = open > .01
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [stage, dark, ...lay]) for (const o of s.children) {
          o.material.dispose()
          o.geometry.dispose()
        }
        for (const o of [quad, ...skins, depth, shade, world]) o.dispose()
      })
    },
  }
}
