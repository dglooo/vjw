// ЧУЖАЯ ТЕНЬ · Three.js r187 (MIT). Plaster bodies under one low sun, and shadows that belong to plates nobody sees.
import {
  AddEquation, BackSide, BoxGeometry, BufferAttribute, CustomBlending, IcosahedronGeometry, InstancedBufferAttribute, OneFactor, OneMinusSrcAlphaFactor, ZeroFactor, Data3DTexture, DataTexture, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, FloatType, GLSL3, HalfFloatType, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, Matrix3, Mesh, OrthographicCamera, BufferGeometry, PlaneGeometry, RawShaderMaterial, RedFormat, RepeatWrapping, RGBAFormat, Scene, Shape, UnsignedByteType, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { smooth } from '../../scenes/flight'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import lensFrag from '../ash/lens.frag?raw'
import opticFrag from '../twice/optic.frag?raw'
import { FORMS, sides, SPAN } from './forms'
import { about, CELLS, pieces, STRIDE, times } from './pieces'
import { casters, fall, hang, ray, shoot, tall, WALL, type Giant, type P3, type Plate } from './shots'
import formsFrag from './forms.frag?raw'
import plasterFrag from './plaster.frag?raw'
import hallGlsl from './hall.glsl?raw'
import roomVert from './room.vert?raw'
import roomFrag from './room.frag?raw'
import bodyVert from './body.vert?raw'
import bodyFrag from './body.frag?raw'
import solidVert from './solid.vert?raw'
import solidFrag from './solid.frag?raw'
import sliceVert from './slice.vert?raw'
import sliceFrag from './slice.frag?raw'
import crumbVert from './crumb.vert?raw'
import crumbFrag from './crumb.frag?raw'
import dustVert from './dust.vert?raw'
import dustFrag from './dust.frag?raw'
import type { Take } from './score'

const CASTS = 6, CRUMBS = 220, PUFF = 26, MOTES = 130
const LOW = FORMS.map((f, i) => i === 1 ? Math.min(...f.map(p => p[1])) : -1) // the lowest point of an outline; the others turn round their middle
const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 5 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string, part: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part)

export function wrongshadeStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2), val = <T>(value: T) => ({ value })
  const { data, from } = sides(), lines = new DataTexture(data, data.length / 4, 1, RGBAFormat, FloatType)
  lines.needsUpdate = true
  const stone = new Data3DTexture(noiseBytes(256).slice(0, 4 * 32 ** 3), 32, 32, 32)
  stone.format = RGBAFormat
  stone.type = UnsignedByteType
  stone.minFilter = stone.magFilter = LinearFilter
  stone.wrapS = stone.wrapT = stone.wrapR = RepeatWrapping
  stone.needsUpdate = true
  const side = tile ? 1024 : 2048, sheet = [3 * side / 2, side]
  const sheetOf = new WebGLRenderTarget(sheet[0], sheet[1], { type: HalfFloatType, format: RedFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
  const skin = (n: number) => new WebGLRenderTarget(n, n, { type: HalfFloatType, depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 })
  const rough = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false }), plaster = skin(side), sand = skin(1024)
  const world = fit(null, 16, 16, 1), soft = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false }), sharp = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false })

  const heap = pieces()
  const u = {
    uSides: val(lines), uFrom: val(from), uHeight: val(rough.texture), uForms: val(sheetOf.texture), uPlaster: val(plaster.texture), uSand: val(sand.texture), uStone: val(stone), uRes: val([16, 16] as readonly number[]),
    uEyeAt: val(new Vector3()), uSun: val(new Vector3(0, 1, 0)), uFocus: val([9, 5, 18]), uLook: val(new Matrix3()), uTan: val([1, 1]), uCast: val(new Float32Array(16 * CASTS)), uSwap: val(0), uDay: val(1), uShade: val(.006), uBounce: val(.09),
    uSlice: val([new Vector3(), new Vector3(), new Vector3()]), uGlow: val(.6), uCoat: val([1, 1] as readonly number[]), uWall: val(WALL), uSeeds: val(heap.seeds.map(p => new Vector3(...p))),
    uCoal: val(.034), uOwn: val(-1), uO: val(new Vector3()), uU: val(new Vector3()), uV: val(new Vector3()), uW: val(new Vector3()),
    uBlows: val(new Float32Array(16)), uTick: val([0, 9]), uField: val([0, 0, 18, 18] as readonly number[]), uDust: val(1), uTime: val(0),
    uWorld: val(world.texture), uBlurred: val(soft.texture),
  }
  const defines = { CASTS, CELLS, PUFF, STEPS: tile ? 48 : 72, SPAN: SPAN.toFixed(2) }
  const flat = { glslVersion: GLSL3, uniforms: u, defines, depthTest: false, depthWrite: false } as const, solid = { depthTest: true, depthWrite: true, side: DoubleSide }
  const pass = (fragment: string, more = {}) => {
    const s = new Scene(), m = new Mesh(quad, new RawShaderMaterial({ ...flat, ...more, vertexShader: quadVert, fragmentShader: fragment }))
    m.frustumCulled = false
    return s.add(m)
  }
  const outline = pass(formsFrag), lay = pass(plasterFrag), strewn = pass(plasterFrag, { defines: { SAND: 1 } }), slope = pass(plasterFrag, { defines: { SLOPE: 1 } }), lens = pass(lensFrag), optic = pass(opticFrag)
  const stage = new Scene()
  const add = (g: InstanceType<typeof BufferGeometry>, vert: string, frag: string, more = {}) => {
    const m = new Mesh(g, new RawShaderMaterial({ ...flat, ...solid, ...more, vertexShader: '#define fwidth(x) 1e-3\n' + hallGlsl + vert, fragmentShader: chunk(frag, hallGlsl) }))
    m.frustumCulled = false
    stage.add(m)
    return m
  }
  const made: InstanceType<typeof BufferGeometry>[] = []
  const shape = (at: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); made.push(g); return g }
  // Two walls of the hall, one triangle of light.
  add(shape([0, 1].flatMap(z => [-1, -1, z, 1, -1, z, 1, 1, z, -1, -1, z, 1, 1, z, -1, 1, z])), roomVert, roomFrag)
  add(shape([1, 0, 0, 0, 1, 0, 0, 0, 1]), sliceVert, sliceFrag)

  const stream = new InstancedInterleavedBuffer(heap.data, STRIDE).setUsage(DynamicDrawUsage), box = new BoxGeometry(2, 2, 2)
  const parts = new InstancedBufferGeometry().copy(box as never) as InstanceType<typeof InstancedBufferGeometry>
  for (const [name, size, at] of [['aAt', 4, 0], ['aTurn', 4, 4], ['aPivot', 3, 8], ['aLow', 3, 11], ['aHigh', 3, 14], ['aPart', 2, 17]] as const) parts.setAttribute(name, new InterleavedBufferAttribute(stream, size, at))
  add(parts, bodyVert, bodyFrag, { side: BackSide })
  const lots = new Float32Array(noiseBytes(256, 7).subarray(0, 4 * CRUMBS)).map(q => q / 255), lot = new InstancedBufferAttribute(lots, 4)
  const strew = (g: InstanceType<typeof BufferGeometry>, n: number) => { const o = new InstancedBufferGeometry().copy(g as never) as InstanceType<typeof InstancedBufferGeometry>; o.setAttribute('aLot', lot); o.instanceCount = n; made.push(o); return o }
  const crumbs = strew(new IcosahedronGeometry(1, 0), CRUMBS)
  for (const flatten of [0, 1]) add(crumbs, crumbVert, crumbFrag, { uniforms: { ...u, uFlat: val(flatten) } })
  add(strew(quad, 4 * PUFF + MOTES), dustVert, dustFrag, { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, blendEquation: AddEquation, depthWrite: false }).renderOrder = 9
  // The black bodies are the same outlines with a thickness.
  const giants = FORMS.map(points => {
    const g = new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))), { depth: 1, bevelEnabled: false, steps: 1 })
    made.push(g)
    const own = { uO: val(new Vector3()), uU: val(new Vector3()), uV: val(new Vector3()), uW: val(new Vector3()), uOwn: val(-1) }
    const mesh = add(g, solidVert, solidFrag, { uniforms: { ...u, ...own } })
    mesh.visible = false
    return { mesh, own }
  })

  let ready = false
  function go(to: InstanceType<typeof WebGLRenderTarget>, scene: InstanceType<typeof Scene>, size: readonly number[]) {
    u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    if (!ready) {
      go(sheetOf, outline, sheet)
      for (const [to, from, n] of [[plaster, lay, side], [sand, strewn, 1024]] as const) {
        rough.setSize(n, n)
        go(rough, from, [n, n])
        go(to, slope, [n, n])
      }
      rough.dispose()
      ready = true
    }
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const
    world.setSize(w, h)
    sharp.setSize(w, h)
    soft.setSize(...half)
    go(world, stage, [w, h])
    go(soft, lens, half)
    go(sharp, optic, [w, h])
    return texture(sharp)
  }
  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  /** A black body on its way up from the floor: 0 is as flat as a shadow, 1 stands. */
  function stand(g: Giant, own: (typeof giants)[number]['own'], up: number, turn: number) {
    const a = up * Math.PI / 2, c = Math.cos(a), k = Math.sin(a), r: P3 = [Math.cos(g.yaw), 0, -Math.sin(g.yaw)], n: P3 = [Math.sin(g.yaw), 0, Math.cos(g.yaw)]
    const v: P3 = g.lies ? [-n[0], 0, -n[2]] : [-n[0] * c, k, -n[2] * c], w: P3 = g.lies ? [0, up, 0] : [n[0] * k, c, n[2] * k]
    const p = Math.cos(turn), q = Math.sin(turn), s = g.size, low = g.lies ? 0 : LOW[g.form] * s
    own.uO.value.set(g.at[0] - v[0] * low, g.at[1] - v[1] * low + .02, g.at[2] - v[2] * low)
    own.uU.value.set(s * (r[0] * p + v[0] * q), s * (r[1] * p + v[1] * q), s * (r[2] * p + v[2] * q))
    own.uV.value.set(s * (v[0] * p - r[0] * q), s * (v[1] * p - r[1] * q), s * (v[2] * p - r[2] * q))
    own.uW.value.set(w[0] * g.thick, w[1] * g.thick, w[2] * g.thick)
  }
  const own3 = (to: { value: InstanceType<typeof Vector3> }, a: number, b: number, floor: boolean, base = 1) => floor ? to.value.set(a, .01 * base, b) : to.value.set(a, b, base * .01 - base * WALL)
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>, time: number) {
      const s = shoot(t.view, t.u, t.orbit * +v.orbit), aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360), jolt = t.jolt * +v.orbit
      z.set(s.at[0] - s.eye[0], s.at[1] - s.eye[1] + .1 * jolt, s.at[2] - s.eye[2]).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + .004 * jolt, c = Math.cos(roll), k = Math.sin(roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(...s.eye)
      u.uFocus.value = [s.focus, s.blur * h / 1080, 20 * h / 1080]
      const from = ray(...s.sun), sun = ray(s.sun[0], s.sun[1] - t.sunk), dim = 1 - t.shut, last = 1 - smooth((t.shut - .72) / .2) // in the end nothing but the slice is lit
      u.uSun.value.set(...sun)
      u.uSwap.value = t.swap
      u.uCoat.value = s.coat.map(q => q * last)
      u.uDay.value = last
      u.uShade.value = .006 * dim
      u.uBounce.value = (t.swap ? .03 : .09) * dim
      const cast = u.uCast.value.fill(0), plates = casters(t.setup, t.stands, t.swap)
      // A shadow is its plate, moved to where it wants to be this time.
      const placed = plates.map((p, i): Plate => {
        const a = t.shades[i], q = p.turn + a.turn, far = .125 * a.step
        return { ...p, turn: q, size: [p.size[0] * a.size, p.size[1] * a.size], at: [p.at[0] + far * (Math.cos(q) * p.size[0] - .72 * Math.sin(q) * p.size[1]), p.at[1] + far * (Math.sin(q) * p.size[0] + .72 * Math.cos(q) * p.size[1])] }
      })
      placed.forEach((p, i) => {
        const a = t.shades[i], plate = hang(p, from), o: P3 = [plate.o[0], plate.o[1] + a.lift, plate.o[2]], { m, t: at } = fall({ ...plate, o }, sun), big = Math.min(...p.size.map(Math.abs))
        cast.set([...m, ...at, o[1], t.grow * (p.form > 5 ? big * 9 : 1), plate.u[1], plate.v[1], a.from < 0 ? p.form : a.from, a.to < 0 ? p.form : a.to, a.mix, a.on, 1 / big, p.own ?? -2], 16 * i)
      })
      let row = 0
      const there = !t.stands || t.setup === 'burst' || !t.swap && t.setup === 'giant'
      if (there) s.bodies.forEach((b, i) => {
        row = heap.lay(row, i, [b.at[0], b.at[1] + t.drop[i] * (b.fall ?? 1), b.at[2]], times(about([0, 1, 0], b.yaw), about([0, 0, 1], b.tip ?? 0)), b.size, t.hits[i])
      })
      parts.instanceCount = row
      stream.needsUpdate = true
      giants.forEach((o, f) => {
        const i = s.giants.findIndex(g => g.form === f), j = t.soak ? plates.findIndex(p => p.form === f) : -1
        o.mesh.visible = false
        if (t.stands && t.up[i] > 0) {
          stand(s.giants[i], o.own, t.up[i], (s.giants[i].spin ?? 0) * t.wind)
          o.mesh.visible = true
        } else if (t.soak && t.soak[j] > 0) { // it lies where its shadow will be and sinks into the plaster
          const p = placed[j], q = Math.cos(p.turn), n = Math.sin(p.turn), [a, b] = p.size, floor = p.on === 'floor'
          own3(o.own.uO, p.at[0], p.at[1], floor)
          own3(o.own.uU, a * q, a * n, floor, 0)
          own3(o.own.uV, -b * n, b * q, floor, 0)
          o.own.uW.value.set(0, floor ? .9 * t.soak[j] : 0, floor ? 0 : 1.6 * t.soak[j])
          o.mesh.visible = true
        }
      })
      // The light leaves through the wall; on a narrow stage the opening comes closer to the middle.
      const inward = Math.min(1, Math.max(.45, aspect / 1.6)), [low, high] = s.slice
      s.slice.forEach((p, i) => u.uSlice.value[i].set(p[0] * (p[2] < -WALL + 1 ? inward : 1), i === 1 ? low[1] + (high[1] - low[1]) * t.thin : p[1], i === 1 ? low[2] + (high[2] - low[2]) * t.thin : p[2]))
      u.uGlow.value = high[1] > 1 ? .9 * t.thin : 0 // a slit in the floor lights nothing beside it
      for (let i = 0; i < 4; i++) {
        const b = t.blows[i], at = b && (b.kind === 'body' ? s.bodies[b.i].at : (t.soak ? s.bodies : s.giants)[b.i]?.at)
        u.uBlows.value.set(at ? [at[0], at[2], b.since, b.force] : [0, 0, 9, 0], 4 * i)
      }
      u.uTick.value = [t.tick % 997, t.ticked]
      u.uField.value = t.setup === 'above' ? [0, -2, 34, 20] : [s.eye[0] + z.x * 7, s.eye[2] + z.z * 7, 15, 15]
      u.uDust.value = +v.dust * (1 - .6 * t.shut)
      u.uTime.value = time
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [stage, outline, lay, strewn, slope, lens, optic]) for (const o of s.children) o.material.dispose()
        for (const o of [...made, quad, box, parts, lines, stone, sheetOf, rough, plaster, sand, world, soft, sharp]) o.dispose()
      })
    },
  }
}
