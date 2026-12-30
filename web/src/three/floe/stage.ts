// ПОДО ЛЬДОМ · Three.js r187 (MIT). A sheet of ice, slabs of the same ice on their edges, their image in the wet face, and what flies.
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, GLSL3, HalfFloatType, IcosahedronGeometry, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, Matrix3, Mesh,
  OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, Vector3, WebGLRenderTarget, ZeroFactor,
} from 'three'
import type { Value } from '../../fx/types'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import quadVert from '../rustle/quad.vert?raw'
import lensFrag from '../quicksilver/lens.frag?raw'
import { net, SPAN } from './cracks'
import { plate } from './plate'
import type { Take } from './score'
import { shoot, tall } from './shots'
import { FORMS } from './slabs'
import bakeFrag from './bake.frag?raw'
import iceGlsl from './ice.glsl?raw'
import crackVert from './crack.vert?raw'
import crackFrag from './crack.frag?raw'
import skyFrag from './sky.frag?raw'
import sheetVert from './sheet.vert?raw'
import sheetFrag from './sheet.frag?raw'
import blockVert from './block.vert?raw'
import blockFrag from './block.frag?raw'
import bitVert from './bit.vert?raw'
import bitFrag from './bit.frag?raw'
import mistVert from './mist.vert?raw'
import mistFrag from './mist.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const chunk = (src: string, part: string) => /precision highp float;\n/.test(src) ? src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + part) : part + src
const EACH = 24, PLACE = 10 // pieces of one form, numbers of a piece
const NEAR = 3.2, FAR = 26

export function floeStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new OrthographicCamera(), quad = new PlaneGeometry(2, 2)
  const GRAIN = tile ? 256 : 1024, MAP = tile ? 256 : 1280
  const target = (w: number, h: number, more = {}) => new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...more })
  const grain = new WebGLRenderTarget(GRAIN, GRAIN, { depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: tile ? 1 : 4 })
  const chips = new WebGLRenderTarget(GRAIN, GRAIN, { depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: tile ? 1 : 4 })
  const near = target(MAP, MAP, { depthBuffer: true }), far = target(MAP * .8, MAP * .8, { depthBuffer: true }), flaws = target(1024, 1024, { depthBuffer: true })
  const mirror = target(16, 16, { depthBuffer: true }), world = fit(null, 16, 16, 1), soft = target(16, 16), sharp = target(16, 16), air = target(16, 16)

  const val = <T>(value: T) => ({ value })
  const u = {
    uIce: val(grain.texture), uChip: val(chips.texture), uNear: val(near.texture), uFar: val(far.texture), uFlaws: val(flaws.texture), uMirror: val(mirror.texture), uRes: val([16, 16] as readonly number[]),
    uNearAt: val([0, 0, NEAR, .8]), uFarAt: val([0, 0, FAR, 3]), uWindow: val([0, 0, 1, 1] as readonly number[]), uNow: val(0),
    uEyeAt: val(new Vector3()), uLook: val(new Matrix3()), uTan: val([1, 1]), uFocus: val([5, 0]), uMirrored: val(0),
    uFire: val(new Float32Array(8)), uEmber: val(.1), uBody: val([0, 0, 0, 1]), uDrift: val(0), uBlow: val(new Float32Array(16)), uSwell: val([0, 0, 0, 0]), uThick: val(1.05), uHat: val(0), uTick: val(0), uFrost: val([0, 0, 0, 0]), uPlace: val([0, 0]), uFoot: val(new Float32Array(24)), uAir: val(0), uSpit: val(new Float32Array(24)), uSpitTo: val(new Float32Array(24)), uHaze: val(air.texture),
    uSharp: val(world.texture), uSoft: val(soft.texture),
  }
  const flat = { glslVersion: GLSL3, uniforms: u, depthTest: false, depthWrite: false } as const, solid = { ...flat, depthTest: true, depthWrite: true, side: DoubleSide } as const
  const mesh = (geometry: InstanceType<typeof BufferGeometry>, more: object, order = 0) => {
    const m = new Mesh(geometry, new RawShaderMaterial(more))
    m.frustumCulled = false
    m.renderOrder = order
    return m
  }
  const pass = (fragment: string, more = {}) => new Scene().add(mesh(quad, { ...flat, ...more, vertexShader: quadVert, fragmentShader: fragment }))
  const instanced = (from: InstanceType<typeof BufferGeometry>, stream: InstanceType<typeof InstancedInterleavedBuffer>, parts: readonly (readonly [string, number, number])[]) => {
    const g = new InstancedBufferGeometry().copy(from as never) as InstanceType<typeof InstancedBufferGeometry>
    for (const [name, size, at] of parts) g.setAttribute(name, new InterleavedBufferAttribute(stream, size, at))
    g.instanceCount = 0
    return g
  }

  const bake = pass(bakeFrag), chip = pass(bakeFrag, { defines: { CHIP: 1 } }), lens = pass(lensFrag), print = pass(lensFrag, { defines: { MERGE: 1 } })
  // Maps of the cracks: one for the sheet, one for the flaws inside the slabs.
  const steps = new InstancedInterleavedBuffer(new Float32Array(3000 * SPAN), SPAN).setUsage(DynamicDrawUsage), parts = [['aSpan', 4, 0], ['aLife', 4, 4]] as const
  const spans = instanced(quad, steps, parts), inner = net(3000)
  for (let i = 0; i < 4; i++) {
    const h = (k: number) => { const s = Math.sin(i * 5.3 + k * 2.7 + 1) * 43758.5453; return s - Math.floor(s) }
    const o = 20 * i // four sets side by side, each has its own window
    inner.run([o - 1.6 + 1.2 * h(1), 7.4], [o + .2 + 1.4 * h(2), -1.6], i * 11 + 5, { gape: 0, force: .95, forks: 4, stray: .1 })
    inner.run([o - 4.5, 4.4 - 2 * h(3)], [o + 3, 1.6 + 1.5 * h(4)], i * 11 + 6, { gape: 0, force: .55, forks: 3, stray: .12 })
    inner.run([o - .5 + h(5), 5.6], [o + 4, .4 + h(6)], i * 11 + 7, { gape: 0, force: .5, forks: 2, stray: .1 })
    for (let k = 0; k < 9; k++) {
      const x = o - 3.5 + 6.5 * h(10 + k), y = -.5 + 7 * h(20 + k), a = (k % 3 ? -.25 : 1.2) + .7 * (h(30 + k) - .5), l = 1 + 2.4 * h(40 + k)
      inner.run([x, y], [x + l * Math.cos(a), y + l * Math.sin(a)], i * 11 + 40 + k, { gape: 0, force: .22 + .3 * h(50 + k), forks: 2, stray: .16 })
    }
  }
  const map = new Scene().add(mesh(quad, { ...solid, defines: { EMPTY: 1 }, vertexShader: 'in vec3 position;out vec2 vAt;flat out vec4 vSpan;flat out vec2 vForm;void main(){vAt=vec2(0.);vSpan=vec4(0.);vForm=vec2(0.);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: crackFrag })).add(mesh(spans, { ...solid, vertexShader: crackVert, fragmentShader: crackFrag }, 1))

  // The sheet: rings around the lens, each a little wider than the last.
  const rings = tile ? 60 : 110, spokes = tile ? 72 : 180, disc = new BufferGeometry(), at = new Float32Array(3 * (rings + 1) * spokes), order: number[] = []
  for (let r = 0; r <= rings; r++) for (let s = 0; s < spokes; s++) {
    const l = r ? .05 * (3600 ** (r / rings)) : 0, a = 2 * Math.PI * s / spokes, i = r * spokes + s, j = r * spokes + (s + 1) % spokes
    at.set([l * Math.cos(a), 0, l * Math.sin(a)], 3 * i)
    if (r < rings) order.push(i, j, i + spokes, j, j + spokes, i + spokes)
  }
  disc.setAttribute('position', new BufferAttribute(at, 3))
  disc.setIndex(order)

  const world_ = new Scene().add(mesh(quad, { ...solid, vertexShader: quadVert, fragmentShader: chunk(skyFrag, iceGlsl) })).add(mesh(disc, { ...solid, vertexShader: chunk(sheetVert, iceGlsl), fragmentShader: chunk(sheetFrag, iceGlsl) }, 2))
  const mirrored = new Scene().add(mesh(quad, { ...solid, vertexShader: quadVert, fragmentShader: chunk(skyFrag, iceGlsl) }))
  const ice = new RawShaderMaterial({ ...solid, vertexShader: chunk(blockVert, iceGlsl), fragmentShader: chunk(blockFrag, iceGlsl) })
  const forms = FORMS.map(({ line, thick }, i) => {
    const p = plate(line, thick, i * 3.1 + 2, i < 4 ? tile ? .4 : .085 : .12, i === 0 ? .3 : i < 4 ? .2 : .06), g = new BufferGeometry(), stream = new InstancedInterleavedBuffer(new Float32Array(EACH * PLACE), PLACE).setUsage(DynamicDrawUsage)
    g.setAttribute('position', new BufferAttribute(p.position, 3))
    g.setAttribute('aRim', new BufferAttribute(p.rim, 1))
    g.setIndex(new BufferAttribute(p.index, 1))
    const many = instanced(g, stream, [['aPlace', 4, 0], ['aTurn', 4, 4], ['aKind', 2, 8]])
    many.setIndex(g.index)
    for (const scene of [world_, mirrored]) {
      const m = new Mesh(many, ice)
      m.frustumCulled = false
      m.renderOrder = 1
      scene.add(m)
    }
    return { thick, stream, many }
  })

  const over = { transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } as const
  const count = (from: InstanceType<typeof BufferGeometry>, n: number) => {
    const g = new InstancedBufferGeometry().copy(from as never) as InstanceType<typeof InstancedBufferGeometry>
    g.instanceCount = n
    return g
  }
  const crystal = new IcosahedronGeometry(1, 0), DROPS = tile ? 500 : 7200, SPLINTERS = tile ? 24 : 110, drops = count(quad, DROPS), splinters = count(crystal, SPLINTERS), puffs = count(quad, tile ? 18 : 72)
  world_.add(mesh(splinters, { ...solid, defines: { SPLINTER: 1 }, vertexShader: chunk(bitVert, iceGlsl), fragmentShader: chunk(bitFrag, iceGlsl) }, 3))
  world_.add(mesh(drops, { ...solid, ...over, blendDst: OneFactor, depthWrite: false, vertexShader: chunk(bitVert, iceGlsl), fragmentShader: chunk(bitFrag, iceGlsl) }, 4))
  const vapour = new Scene().add(mesh(puffs, { ...flat, ...over, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor, vertexShader: chunk(mistVert, iceGlsl), fragmentShader: chunk(mistFrag, iceGlsl) }))
  const veil = pass('precision highp float;uniform sampler2D uHaze;uniform vec2 uRes;layout(location=0) out vec4 outColor;void main(){outColor=texture(uHaze,gl_FragCoord.xy/uRes);}', over)
  let baked = false, mapped = '', counted = -1, busy = 0
  const go = (to: typeof near, scene: typeof bake, size: readonly number[]) => {
    u.uRes.value = size
    R.setRenderTarget(to)
    R.render(scene, camera)
  }
  /** What never changes: the grain of the ice and the flaws inside four slabs. */
  function prepare() {
    if (baked) return
    baked = true
    gl.bindVertexArray(null)
    go(grain, bake, [GRAIN, GRAIN])
    go(chips, chip, [GRAIN, GRAIN])
    ;(steps.array as Float32Array).set(inner.data)
    steps.needsUpdate = true
    spans.instanceCount = inner.count
    u.uNow.value = 1
    flaws.scissorTest = true
    for (let i = 0; i < 4; i++) {
      flaws.viewport.set(512 * (i % 2), 512 * (i >> 1), 512, 512)
      flaws.scissor.copy(flaws.viewport)
      u.uWindow.value = [20 * i, 2.8, 4.8, 1.2]
      go(flaws, map, [512, 512])
    }
  }
  function draw(w: number, h: number, now: number) {
    gl.bindVertexArray(null)
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)] as const
    world.setSize(w, h)
    sharp.setSize(w, h)
    soft.setSize(...half)
    air.setSize(...half)
    mirror.setSize(...half)
    if (busy) for (const [to, at] of [[near, u.uNearAt.value], [far, u.uFarAt.value]] as const) {
      u.uWindow.value = at
      u.uNow.value = now
      go(to, map, [to.width, to.height])
    }
    u.uMirrored.value = 1
    go(mirror, mirrored, half)
    u.uMirrored.value = 0
    go(world, world_, [w, h])
    go(air, vapour, half)
    R.autoClear = false
    go(world, veil, [w, h])
    R.autoClear = true
    go(soft, lens, half)
    go(sharp, print, [w, h])
    return texture(sharp)
  }

  const x = new Vector3(), y = new Vector3(), z = new Vector3()
  return {
    warm() {
      guard('upload', () => {
        prepare()
        for (const f of forms) f.many.instanceCount = 1 // of no size: the driver builds the pipeline now, not on the first slab
        draw(16, 16, 0)
      })
    },
    render(w: number, h: number, t: Take, v: Readonly<Record<string, Value>>) {
      const s = shoot(t.setup, t.u, t.orbit * +v.orbit), aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360)
      // The lens lies on the ice: every blow throws it up as well.
      const jump = s.eye[1] > 3 ? .8 * t.thud : t.ride(s.eye[0], s.eye[2]) + .42 * t.thud
      z.set(s.at[0] - s.eye[0], s.at[1] - s.eye[1] - .7 * jump, s.at[2] - s.eye[2]).normalize()
      x.crossVectors(z, y.set(0, 1, 0)).normalize()
      y.crossVectors(x, z)
      const roll = s.roll + .1 * t.thud, c = Math.cos(roll), k = Math.sin(roll), r = x.clone().multiplyScalar(c).addScaledVector(y, k)
      y.multiplyScalar(c).addScaledVector(x, -k)
      u.uLook.value.set(r.x, y.x, z.x, r.y, y.y, z.y, r.z, y.z, z.z)
      u.uTan.value = [tan * aspect, tan]
      u.uEyeAt.value.set(s.eye[0], s.eye[1] + jump, s.eye[2])
      u.uFocus.value = [s.focus, 9 * s.blur * h / 1080]
      u.uFire.value.set(t.fire)
      u.uEmber.value = t.ember
      u.uBody.value = [...t.body]
      u.uDrift.value = .004 * t.sim
      u.uBlow.value.set(t.blows)
      u.uSwell.value = [...t.swell, 0, 0]
      u.uFoot.value.set(t.feet)
      u.uFrost.value = t.frost
      u.uHat.value = t.shiver
      u.uTick.value = t.tick
      u.uPlace.value = [t.setup.charCodeAt(0) * 3.71, t.setup.charCodeAt(1) * 2.13]
      u.uAir.value = t.sim
      u.uSpit.value.set(t.spit)
      u.uSpitTo.value.set(t.spitTo)

      drops.instanceCount = Math.round(DROPS * +v.splinters)
      splinters.instanceCount = Math.round(SPLINTERS * +v.splinters)
      for (const [i, f] of forms.entries()) {
        const mine = t.slabs.filter(q => q.form === i).slice(0, EACH), data = f.stream.array as Float32Array
        mine.forEach((q, j) => data.set([...q.pose, q.own, f.thick], j * PLACE))
        f.many.instanceCount = mine.length
        f.stream.needsUpdate = true
      }
      if (!baked) guard('upload', prepare)
      // The maps are drawn again only while a tip is running or the lens lies elsewhere.
      const flatly = Math.hypot(z.x, z.z) || 1, ahead = (l: number) => [s.eye[0] + z.x / flatly * l, s.eye[2] + z.z / flatly * l], key = `${t.setup} ${t.seed}`
      if (key !== mapped) {
        u.uNearAt.value = [...ahead(NEAR * .82), NEAR, .8]
        u.uFarAt.value = [...ahead(FAR * .6), FAR, 3]
      }
      if (counted !== t.cracks.count) {
        ;(steps.array as Float32Array).set(t.cracks.data)
        steps.needsUpdate = true
      }
      spans.instanceCount = t.cracks.count
      busy = +(key !== mapped || counted !== t.cracks.count || t.sim <= t.cracks.until + .1)
      ;[mapped, counted] = [key, t.cracks.count]
      return guard('render', () => draw(w, h, t.sim), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of [bake, chip, lens, print, map, world_, mirrored, vapour, veil]) for (const o of s.children) o.material.dispose()
        for (const { many } of forms) many.dispose()
        for (const o of [quad, spans, disc, crystal, drops, splinters, puffs, air, grain, chips, near, far, flaws, mirror, world, soft, sharp]) o.dispose()
      })
    },
  }
}
